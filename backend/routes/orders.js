// ============================================================================
// Orders, Transactional Checkout, File I/O Receipts & Post-Delivery Reviews
// ============================================================================

const express = require("express");
const fs = require("node:fs/promises");
const path = require("node:path");
const pool = require("../db");
const {
  InsufficientStockError,
  roundMoney,
  calculateDiscount,
  createNotification,
  asyncHandler,
} = require("../utils/helpers");

const router = express.Router();
const RECEIPTS_DIR = path.join(__dirname, "..", "receipts");

router.get(
  "/orders",
  asyncHandler(async (req, res) => {
    const { buyerId, farmerId } = req.query;

    let orderSql = `
      SELECT DISTINCT
        o.order_id,
        o.buyer_id,
        o.buyer_name,
        o.delivery_address,
        o.coupon_code,
        o.discount_amount,
        o.total_amount,
        o.order_status,
        o.receipt_file,
        o.order_date,
        pay.payment_method,
        pay.payment_status
      FROM orders o
      LEFT JOIN payments pay ON pay.order_id = o.order_id
      JOIN order_items oi ON oi.order_id = o.order_id
      JOIN products p ON oi.product_id = p.product_id
      WHERE 1 = 1
    `;
    const params = [];

    if (buyerId) {
      orderSql += " AND o.buyer_id = ?";
      params.push(Number(buyerId));
    }
    if (farmerId) {
      orderSql += " AND p.farmer_id = ?";
      params.push(Number(farmerId));
    }

    orderSql += " ORDER BY o.order_date DESC, o.order_id DESC";
    const [orders] = await pool.query(orderSql, params);

    if (orders.length === 0) return res.json([]);

    const orderIds = orders.map((o) => o.order_id);
    const [items] = await pool.query(
      `SELECT
         oi.order_item_id,
         oi.order_id,
         oi.product_id,
         oi.quantity,
         oi.unit_price,
         oi.subtotal,
         oi.expected_available_date,
         p.product_name,
         p.unit,
         p.farmer_id,
         p.farmer_name,
         r.review_id IS NOT NULL AS has_review
       FROM order_items oi
       JOIN products p ON oi.product_id = p.product_id
       LEFT JOIN reviews r ON r.order_item_id = oi.order_item_id
       WHERE oi.order_id IN (?)`,
      [orderIds]
    );

    const result = orders.map((order) => ({
      ...order,
      items: items.filter((item) => item.order_id === order.order_id),
    }));

    res.json(result);
  })
);

router.post("/orders", async (req, res, next) => {
  const connection = await pool.getConnection();
  try {
    const {
      buyerId,
      buyerName,
      deliveryAddress,
      paymentMethod,
      upiId,
      couponCode,
      isPreorder,
      items,
    } = req.body;

    if (!buyerId || !buyerName || !deliveryAddress || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: "Buyer info, delivery address, and cart items are required." });
    }

    await connection.beginTransaction();

    let rawSubtotal = 0;
    const preparedItems = [];
    const farmerIdsToNotify = new Set();

    for (const item of items) {
      const productId = Number(item.productId);
      const qty = Number(item.quantity);

      const [prodRows] = await connection.query(
        "SELECT product_id, product_name, farmer_id, price, quantity, unit, available_from FROM products WHERE product_id = ? FOR UPDATE",
        [productId]
      );

      if (prodRows.length === 0) {
        throw new Error(`Product #${productId} was not found.`);
      }

      const product = prodRows[0];
      if (!isPreorder && product.quantity < qty) {
        throw new InsufficientStockError(
          `Not enough stock for ${product.product_name} (only ${product.quantity} ${product.unit} left).`
        );
      }

      const lineSubtotal = roundMoney(qty * Number(product.price));
      rawSubtotal = roundMoney(rawSubtotal + lineSubtotal);
      farmerIdsToNotify.add(product.farmer_id);

      preparedItems.push({
        productId,
        productName: product.product_name,
        unit: product.unit,
        qty,
        unitPrice: roundMoney(product.price),
        subtotal: lineSubtotal,
        expectedAvailableDate: isPreorder ? product.available_from : null,
      });

      if (!isPreorder) {
        await connection.query("UPDATE products SET quantity = quantity - ? WHERE product_id = ?", [
          qty,
          productId,
        ]);
      }
    }

    let discountAmount = 0;
    let appliedCoupon = null;
    if (couponCode) {
      const [couponRows] = await connection.query(
        "SELECT code, discount_percent FROM coupons WHERE code = ? AND is_active = TRUE",
        [couponCode.trim().toUpperCase()]
      );
      if (couponRows.length > 0) {
        appliedCoupon = couponRows[0].code;
        discountAmount = calculateDiscount(rawSubtotal, couponRows[0].discount_percent);
      }
    }

    const totalAmount = Math.max(1, roundMoney(rawSubtotal - discountAmount));
    const initialStatus = isPreorder ? "PREORDERED" : "PLACED";

    const [orderResult] = await connection.query(
      `INSERT INTO orders (buyer_id, buyer_name, delivery_address, coupon_code, discount_amount, total_amount, order_status)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [buyerId, buyerName.trim(), deliveryAddress.trim(), appliedCoupon, discountAmount, totalAmount, initialStatus]
    );

    const orderId = orderResult.insertId;

    for (const item of preparedItems) {
      await connection.query(
        `INSERT INTO order_items (order_id, product_id, quantity, unit_price, subtotal, expected_available_date)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [orderId, item.productId, item.qty, item.unitPrice, item.subtotal, item.expectedAvailableDate]
      );
    }

    const cleanMethod = paymentMethod === "UPI" ? "UPI" : "COD";
    const payStatus = cleanMethod === "UPI" ? "PAID" : "PENDING";
    await connection.query(
      "INSERT INTO payments (order_id, payment_method, upi_id, amount, payment_status) VALUES (?, ?, ?, ?, ?)",
      [orderId, cleanMethod, cleanMethod === "UPI" ? (upiId || "").trim() : null, totalAmount, payStatus]
    );

    await connection.query("DELETE FROM cart_items WHERE user_id = ? AND is_preorder = ?", [
      buyerId,
      Boolean(isPreorder),
    ]);

    // Write File I/O Text Receipt
    await fs.mkdir(RECEIPTS_DIR, { recursive: true });
    const receiptFile = `receipt_order_${orderId}.txt`;
    const receiptLines = [
      "==========================================",
      "           HARVEST HUB INVOICE            ",
      "==========================================",
      `Order ID     : #${orderId}`,
      `Date         : ${new Date().toLocaleString("en-IN")}`,
      `Status       : ${initialStatus}`,
      `Buyer        : ${buyerName}`,
      `Delivery To  : ${deliveryAddress}`,
      `Payment      : ${cleanMethod} (${payStatus})`,
      "------------------------------------------",
      ...preparedItems.map(
        (i) => `${i.productName} (${i.qty} ${i.unit} x Rs.${i.unitPrice}) = Rs.${i.subtotal}`
      ),
      "------------------------------------------",
      `Subtotal     : Rs.${rawSubtotal}`,
      appliedCoupon ? `Coupon (${appliedCoupon}) : -Rs.${discountAmount}` : "Discount     : Rs.0",
      `Total Paid   : Rs.${totalAmount}`,
      "==========================================",
    ];
    const receiptText = receiptLines.join("\n");
    await fs.writeFile(path.join(RECEIPTS_DIR, receiptFile), receiptText, "utf8");
    await connection.query("UPDATE orders SET receipt_file = ? WHERE order_id = ?", [receiptFile, orderId]);

    await createNotification(
      connection,
      buyerId,
      `Order #${orderId} (${initialStatus}) placed for ₹${totalAmount}.`
    );
    for (const fId of farmerIdsToNotify) {
      await createNotification(
        connection,
        fId,
        `New ${isPreorder ? "pre-order" : "order"} #${orderId} received from ${buyerName}.`
      );
    }

    await connection.commit();
    res.status(201).json({
      message: `${isPreorder ? "Pre-order" : "Order"} #${orderId} placed successfully!`,
      orderId,
      receiptFile,
      receiptText,
    });
  } catch (error) {
    await connection.rollback();
    if (!error.statusCode) error.statusCode = 400;
    next(error);
  } finally {
    connection.release();
  }
});

router.patch("/orders/:id/status", async (req, res, next) => {
  const connection = await pool.getConnection();
  try {
    const orderId = Number(req.params.id);
    const { status } = req.body;
    const allowed = ["PLACED", "PREORDERED", "CONFIRMED", "SHIPPED", "DELIVERED", "CANCELLED"];

    if (!allowed.includes(status)) {
      return res.status(400).json({ message: "Invalid order status." });
    }

    await connection.beginTransaction();

    const [orders] = await connection.query(
      "SELECT order_id, buyer_id, order_status FROM orders WHERE order_id = ? FOR UPDATE",
      [orderId]
    );
    if (orders.length === 0) {
      throw new Error("Order not found.");
    }

    const prevStatus = orders[0].order_status;

    if (status === "CANCELLED" && prevStatus !== "CANCELLED" && prevStatus !== "PREORDERED") {
      const [items] = await connection.query(
        "SELECT product_id, quantity FROM order_items WHERE order_id = ?",
        [orderId]
      );
      for (const item of items) {
        await connection.query("UPDATE products SET quantity = quantity + ? WHERE product_id = ?", [
          item.quantity,
          item.product_id,
        ]);
      }
      await connection.query(
        "UPDATE payments SET payment_status = 'REFUNDED' WHERE order_id = ? AND payment_status = 'PAID'",
        [orderId]
      );
    }

    await connection.query("UPDATE orders SET order_status = ? WHERE order_id = ?", [status, orderId]);
    await createNotification(
      connection,
      orders[0].buyer_id,
      `Your Order #${orderId} status updated to ${status}.`
    );

    await connection.commit();
    res.json({ message: `Order #${orderId} updated to ${status}.` });
  } catch (error) {
    await connection.rollback();
    if (!error.statusCode) error.statusCode = 400;
    next(error);
  } finally {
    connection.release();
  }
});

// --- Reviews (Allowed only after DELIVERED, one per order_item) ---
router.post(
  "/reviews",
  asyncHandler(async (req, res) => {
    const { orderItemId, buyerId, rating, comment } = req.body;
    const numRating = Number(rating);

    if (!orderItemId || !buyerId || numRating < 1 || numRating > 5) {
      return res.status(400).json({ message: "Please select a rating between 1 and 5." });
    }

    const [rows] = await pool.query(
      `SELECT oi.order_item_id, oi.product_id, p.farmer_id, p.product_name, o.buyer_id, o.order_status
       FROM order_items oi
       JOIN orders o ON oi.order_id = o.order_id
       JOIN products p ON oi.product_id = p.product_id
       WHERE oi.order_item_id = ?`,
      [Number(orderItemId)]
    );

    if (rows.length === 0) {
      return res.status(404).json({ message: "Order item not found." });
    }
    const item = rows[0];
    if (item.buyer_id !== Number(buyerId)) {
      return res.status(403).json({ message: "You can only review your own orders." });
    }
    if (item.order_status !== "DELIVERED") {
      return res.status(400).json({ message: "You can only leave a review after delivery." });
    }

    try {
      await pool.query(
        `INSERT INTO reviews (order_item_id, product_id, farmer_id, buyer_id, rating, comment)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [item.order_item_id, item.product_id, item.farmer_id, Number(buyerId), numRating, (comment || "").trim()]
      );
    } catch (err) {
      if (err.code === "ER_DUP_ENTRY") {
        return res.status(409).json({ message: "You already reviewed this item." });
      }
      throw err;
    }

    await createNotification(
      pool,
      item.farmer_id,
      `You received a ${numRating}/5 review on ${item.product_name}!`
    );

    res.status(201).json({ message: "Thank you for your review!" });
  })
);

module.exports = router;

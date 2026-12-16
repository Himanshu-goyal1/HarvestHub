// ============================================================================
// Persistent Cart, Coupons & Wishlist Routes
// ============================================================================

const express = require("express");
const pool = require("../db");
const { asyncHandler } = require("../utils/helpers");

const router = express.Router();

// --- Persistent Cart ---
router.get(
  "/cart/:userId",
  asyncHandler(async (req, res) => {
    const [rows] = await pool.query(
      `SELECT
         ci.cart_item_id,
         ci.product_id,
         ci.quantity,
         ci.is_preorder,
         p.product_name,
         p.price,
         p.unit,
         p.farmer_name,
         p.quantity AS max_stock,
         p.available_from
       FROM cart_items ci
       JOIN products p ON ci.product_id = p.product_id
       WHERE ci.user_id = ?
       ORDER BY ci.added_at DESC`,
      [Number(req.params.userId)]
    );
    res.json(rows);
  })
);

router.post(
  "/cart",
  asyncHandler(async (req, res) => {
    const { userId, productId, quantity, isPreorder } = req.body;
    await pool.query(
      `INSERT INTO cart_items (user_id, product_id, quantity, is_preorder)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE quantity = quantity + VALUES(quantity)`,
      [Number(userId), Number(productId), Number(quantity || 1), Boolean(isPreorder)]
    );
    res.status(201).json({ message: "Added to cart." });
  })
);

router.put(
  "/cart/:cartItemId",
  asyncHandler(async (req, res) => {
    const qty = Number(req.body.quantity);
    if (qty <= 0) {
      await pool.query("DELETE FROM cart_items WHERE cart_item_id = ?", [
        Number(req.params.cartItemId),
      ]);
      return res.json({ message: "Item removed from cart." });
    }
    await pool.query("UPDATE cart_items SET quantity = ? WHERE cart_item_id = ?", [
      qty,
      Number(req.params.cartItemId),
    ]);
    res.json({ message: "Cart updated." });
  })
);

router.delete(
  "/cart/:cartItemId",
  asyncHandler(async (req, res) => {
    await pool.query("DELETE FROM cart_items WHERE cart_item_id = ?", [
      Number(req.params.cartItemId),
    ]);
    res.json({ message: "Item removed." });
  })
);

// --- Coupons ---
router.post(
  "/coupons/validate",
  asyncHandler(async (req, res) => {
    const code = String(req.body.code || "").trim().toUpperCase();
    const [rows] = await pool.query(
      "SELECT code, discount_percent FROM coupons WHERE code = ? AND is_active = TRUE",
      [code]
    );
    if (rows.length === 0) {
      return res.status(404).json({ message: "Invalid or expired coupon code." });
    }
    res.json(rows[0]);
  })
);

// --- Wishlist ---
router.get(
  "/wishlist/:userId",
  asyncHandler(async (req, res) => {
    const [rows] = await pool.query("SELECT product_id FROM wishlist WHERE user_id = ?", [
      Number(req.params.userId),
    ]);
    res.json(rows.map((r) => r.product_id));
  })
);

router.post(
  "/wishlist/toggle",
  asyncHandler(async (req, res) => {
    const { userId, productId } = req.body;
    const [existing] = await pool.query(
      "SELECT wishlist_id FROM wishlist WHERE user_id = ? AND product_id = ?",
      [Number(userId), Number(productId)]
    );

    if (existing.length > 0) {
      await pool.query("DELETE FROM wishlist WHERE wishlist_id = ?", [existing[0].wishlist_id]);
      return res.json({ saved: false });
    }

    await pool.query("INSERT INTO wishlist (user_id, product_id) VALUES (?, ?)", [
      Number(userId),
      Number(productId),
    ]);
    res.json({ saved: true });
  })
);

module.exports = router;

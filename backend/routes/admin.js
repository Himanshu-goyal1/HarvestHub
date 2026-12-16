// ============================================================================
// Admin Dashboard Overview & Farmer Approval Routes
// ============================================================================

const express = require("express");
const pool = require("../db");
const { createNotification, asyncHandler } = require("../utils/helpers");

const router = express.Router();

router.get(
  "/admin/overview",
  asyncHandler(async (req, res) => {
    const [farmers] = await pool.query(
      "SELECT user_id, name, email, city, phone, is_approved, created_at FROM users WHERE role = 'farmer' ORDER BY created_at DESC"
    );

    const [products] = await pool.query(
      `SELECT p.product_id, p.product_name, p.farmer_name, p.price, p.quantity, p.unit, p.is_active, c.category_name
       FROM products p
       JOIN categories c ON p.category_id = c.category_id
       ORDER BY p.created_at DESC`
    );

    const [report] = await pool.query(
      `SELECT
         (SELECT COUNT(*) FROM users WHERE role = 'buyer') AS totalBuyers,
         (SELECT COUNT(*) FROM users WHERE role = 'farmer') AS totalFarmers,
         (SELECT COUNT(*) FROM orders) AS totalOrders,
         (SELECT COALESCE(SUM(total_amount), 0) FROM orders WHERE order_status != 'CANCELLED') AS platformRevenue`
    );

    const [ordersByStatus] = await pool.query(
      "SELECT order_status, COUNT(*) AS count FROM orders GROUP BY order_status"
    );

    res.json({
      farmers,
      products,
      report: report[0],
      ordersByStatus,
    });
  })
);

router.patch(
  "/admin/farmers/:id/approve",
  asyncHandler(async (req, res) => {
    const farmerId = Number(req.params.id);
    const isApproved = Boolean(req.body.isApproved);

    await pool.query("UPDATE users SET is_approved = ? WHERE user_id = ? AND role = 'farmer'", [
      isApproved,
      farmerId,
    ]);

    await createNotification(
      pool,
      farmerId,
      isApproved
        ? "Your farmer account has been approved by Admin! Your crops are now live."
        : "Your farmer account approval was paused by Admin."
    );

    res.json({ message: isApproved ? "Farmer approved." : "Farmer unapproved." });
  })
);

module.exports = router;

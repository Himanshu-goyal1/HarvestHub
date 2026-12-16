// ============================================================================
// Farmer Dashboard Analytics & Low-Stock Alert Routes
// ============================================================================

const express = require("express");
const pool = require("../db");
const { asyncHandler } = require("../utils/helpers");

const router = express.Router();

router.get(
  "/farmer/stats",
  asyncHandler(async (req, res) => {
    const farmerId = Number(req.query.farmerId);
    if (!farmerId) {
      return res.status(400).json({ message: "farmerId is required." });
    }

    const [revenueRows] = await pool.query(
      `SELECT COALESCE(SUM(oi.subtotal), 0) AS totalRevenue
       FROM order_items oi
       JOIN orders o ON oi.order_id = o.order_id
       JOIN products p ON oi.product_id = p.product_id
       WHERE p.farmer_id = ? AND o.order_status != 'CANCELLED'`,
      [farmerId]
    );

    const [statusCounts] = await pool.query(
      `SELECT o.order_status, COUNT(DISTINCT o.order_id) AS orderCount
       FROM orders o
       JOIN order_items oi ON oi.order_id = o.order_id
       JOIN products p ON oi.product_id = p.product_id
       WHERE p.farmer_id = ?
       GROUP BY o.order_status`,
      [farmerId]
    );

    const [topProducts] = await pool.query(
      `SELECT p.product_id, p.product_name, SUM(oi.quantity) AS totalSold, SUM(oi.subtotal) AS revenue
       FROM order_items oi
       JOIN orders o ON oi.order_id = o.order_id
       JOIN products p ON oi.product_id = p.product_id
       WHERE p.farmer_id = ? AND o.order_status != 'CANCELLED'
       GROUP BY p.product_id, p.product_name
       ORDER BY totalSold DESC
       LIMIT 5`,
      [farmerId]
    );

    const [lowStockProducts] = await pool.query(
      `SELECT product_id, product_name, quantity, unit
       FROM products
       WHERE farmer_id = ? AND is_active = TRUE AND quantity < 25
       ORDER BY quantity ASC`,
      [farmerId]
    );

    res.json({
      totalRevenue: Number(revenueRows[0].totalRevenue || 0),
      statusCounts,
      topProducts,
      lowStockProducts,
    });
  })
);

module.exports = router;

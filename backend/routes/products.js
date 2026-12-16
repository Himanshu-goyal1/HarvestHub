// ============================================================================
// Categories & Products Routes (Filtering, Season, Pre-orders, Farmer CRUD)
// ============================================================================

const express = require("express");
const pool = require("../db");
const { roundMoney, asyncHandler } = require("../utils/helpers");

const router = express.Router();

router.get(
  "/categories",
  asyncHandler(async (req, res) => {
    const [rows] = await pool.query(
      "SELECT category_id, category_name FROM categories ORDER BY category_name ASC"
    );
    res.json(rows);
  })
);

router.get(
  "/products",
  asyncHandler(async (req, res) => {
    const {
      search,
      category,
      farmerId,
      mode,
      month,
      hideOutOfStock,
      sort,
      includeInactive,
    } = req.query;

    let sql = `
      SELECT
        p.product_id,
        p.product_name,
        p.description,
        p.category_id,
        c.category_name,
        p.farmer_id,
        p.farmer_name,
        u.city AS farmer_location,
        p.price,
        p.quantity,
        p.unit,
        p.grade,
        p.is_organic,
        p.harvest_date,
        p.available_from,
        p.is_active,
        p.created_at,
        COALESCE(ROUND(AVG(r.rating), 1), 0) AS avg_rating,
        COUNT(r.review_id) AS review_count
      FROM products p
      JOIN categories c ON p.category_id = c.category_id
      JOIN users u ON p.farmer_id = u.user_id
      LEFT JOIN reviews r ON r.farmer_id = p.farmer_id
      WHERE 1 = 1
    `;
    const params = [];

    if (includeInactive !== "true") {
      sql += " AND p.is_active = TRUE AND u.is_approved = TRUE";
    }
    if (farmerId) {
      sql += " AND p.farmer_id = ?";
      params.push(Number(farmerId));
    }
    if (category && category !== "All") {
      sql += " AND c.category_name = ?";
      params.push(category);
    }
    if (mode === "preorder") {
      sql += " AND p.available_from IS NOT NULL AND p.available_from > CURDATE()";
    } else if (mode === "order_now") {
      sql += " AND (p.available_from IS NULL OR p.available_from <= CURDATE())";
    }
    if (hideOutOfStock === "true") {
      sql += " AND p.quantity > 0";
    }
    if (month) {
      sql += " AND MONTH(COALESCE(p.harvest_date, p.available_from)) = ?";
      params.push(Number(month));
    }
    if (search && search.trim() !== "") {
      sql += " AND (p.product_name LIKE ? OR p.description LIKE ? OR p.farmer_name LIKE ?)";
      const pattern = `%${search.trim()}%`;
      params.push(pattern, pattern, pattern);
    }

    sql += " GROUP BY p.product_id";

    const sortMap = {
      price_asc: " ORDER BY p.price ASC",
      price_desc: " ORDER BY p.price DESC",
      rating_desc: " ORDER BY avg_rating DESC, review_count DESC",
    };
    sql += sortMap[sort] || " ORDER BY p.created_at DESC, p.product_id DESC";

    const [rows] = await pool.query(sql, params);
    res.json(rows);
  })
);

router.get(
  "/products/:id",
  asyncHandler(async (req, res) => {
    const productId = Number(req.params.id);
    const [rows] = await pool.query(
      `SELECT
         p.*,
         c.category_name,
         u.city AS farmer_location,
         u.phone AS farmer_phone
       FROM products p
       JOIN categories c ON p.category_id = c.category_id
       JOIN users u ON p.farmer_id = u.user_id
       WHERE p.product_id = ?`,
      [productId]
    );

    if (rows.length === 0) {
      return res.status(404).json({ message: "Product not found." });
    }

    const [reviews] = await pool.query(
      `SELECT r.review_id, r.rating, r.comment, r.created_at, u.name AS buyer_name
       FROM reviews r
       JOIN users u ON r.buyer_id = u.user_id
       WHERE r.product_id = ?
       ORDER BY r.created_at DESC`,
      [productId]
    );

    const [farmerRating] = await pool.query(
      "SELECT COALESCE(ROUND(AVG(rating), 1), 0) AS avg_rating, COUNT(*) AS review_count FROM reviews WHERE farmer_id = ?",
      [rows[0].farmer_id]
    );

    res.json({
      ...rows[0],
      farmer_rating: farmerRating[0].avg_rating,
      farmer_review_count: farmerRating[0].review_count,
      reviews,
    });
  })
);

router.post(
  "/products",
  asyncHandler(async (req, res) => {
    const {
      productName,
      description,
      categoryId,
      farmerId,
      farmerName,
      price,
      quantity,
      unit,
      grade,
      isOrganic,
      harvestDate,
      availableFrom,
    } = req.body;

    if (!productName || productName.trim().length < 2) {
      return res.status(400).json({ message: "Product name must be at least 2 characters." });
    }
    if (!price || Number(price) <= 0) {
      return res.status(400).json({ message: "Price must be greater than 0." });
    }

    const [result] = await pool.query(
      `INSERT INTO products
       (product_name, description, category_id, farmer_id, farmer_name, price, quantity, unit, grade, is_organic, harvest_date, available_from, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, TRUE)`,
      [
        productName.trim(),
        (description || "").trim(),
        Number(categoryId),
        Number(farmerId),
        farmerName.trim(),
        roundMoney(price),
        Number(quantity || 0),
        unit || "kg",
        (grade || "Grade A").trim(),
        Boolean(isOrganic),
        harvestDate || null,
        availableFrom || null,
      ]
    );

    res.status(201).json({ message: "Product listed successfully.", product_id: result.insertId });
  })
);

router.put(
  "/products/:id",
  asyncHandler(async (req, res) => {
    const productId = Number(req.params.id);
    const {
      productName,
      description,
      categoryId,
      price,
      quantity,
      unit,
      grade,
      isOrganic,
      harvestDate,
      availableFrom,
      isActive,
    } = req.body;

    await pool.query(
      `UPDATE products
       SET product_name = ?, description = ?, category_id = ?, price = ?, quantity = ?,
           unit = ?, grade = ?, is_organic = ?, harvest_date = ?, available_from = ?, is_active = ?
       WHERE product_id = ?`,
      [
        productName.trim(),
        (description || "").trim(),
        Number(categoryId),
        roundMoney(price),
        Number(quantity || 0),
        unit || "kg",
        (grade || "Grade A").trim(),
        Boolean(isOrganic),
        harvestDate || null,
        availableFrom || null,
        isActive === undefined ? true : Boolean(isActive),
        productId,
      ]
    );

    res.json({ message: "Product updated successfully." });
  })
);

router.delete(
  "/products/:id",
  asyncHandler(async (req, res) => {
    const productId = Number(req.params.id);
    const [orderRows] = await pool.query(
      "SELECT COUNT(*) AS count FROM order_items WHERE product_id = ?",
      [productId]
    );

    if (orderRows[0].count > 0) {
      await pool.query("UPDATE products SET is_active = FALSE WHERE product_id = ?", [productId]);
      return res.json({ message: "Product archived because it has existing orders." });
    }

    await pool.query("DELETE FROM products WHERE product_id = ?", [productId]);
    res.json({ message: "Product deleted successfully." });
  })
);

module.exports = router;

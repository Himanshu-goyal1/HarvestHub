// ============================================================================
// Harvest Hub — Backend REST API Server (Express + MySQL)
// Simple, readable JavaScript implementing Tier 1, Tier 2, and Tier 3 features.
// ============================================================================

const express = require("express");
const cors = require("cors");
const crypto = require("node:crypto");
const fs = require("node:fs/promises");
const path = require("node:path");
require("dotenv").config();

const pool = require("./db");

const app = express();
app.use(cors());
app.use(express.json());

const RECEIPTS_DIR = path.join(__dirname, "receipts");

// ----------------------------------------------------------------------------
// Tier 1: Custom Error Classes & Money / Password Helpers
// ----------------------------------------------------------------------------

class InsufficientStockError extends Error {
  constructor(message) {
    super(message);
    this.name = "InsufficientStockError";
    this.statusCode = 400;
  }
}

class DuplicateEmailError extends Error {
  constructor(message) {
    super(message);
    this.name = "DuplicateEmailError";
    this.statusCode = 409;
  }
}

// Round money safely to 2 decimal places (avoids JS floating-point drift)
function roundMoney(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.round((num + Number.EPSILON) * 100) / 100;
}

function calculateDiscount(subtotal, discountPercent) {
  return roundMoney((Number(subtotal) * Number(discountPercent)) / 100);
}

// Salted PBKDF2 password hashing using Node.js built-in crypto library
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.pbkdf2Sync(password, salt, 10000, 64, "sha512").toString("hex");
  return `${salt}:${hash}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(":")) return false;
  const [salt, originalHash] = storedHash.split(":");
  const checkHash = crypto.pbkdf2Sync(password, salt, 10000, 64, "sha512").toString("hex");
  return crypto.timingSafeEqual(Buffer.from(originalHash, "hex"), Buffer.from(checkHash, "hex"));
}

async function createNotification(connection, userId, message) {
  await connection.query(
    "INSERT INTO notifications (user_id, message) VALUES (?, ?)",
    [userId, message]
  );
}

// ----------------------------------------------------------------------------
// 1. Health Check
// ----------------------------------------------------------------------------
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", app: "Harvest Hub API" });
});

// ----------------------------------------------------------------------------
// 2. Authentication & Profile Routes
// ----------------------------------------------------------------------------
app.post("/api/auth/signup", async (req, res) => {
  try {
    const { name, email, password, role, phone, address, city } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ message: "Name, email, and password are required." });
    }
    if (password.length < 6) {
      return res.status(400).json({ message: "Password must be at least 6 characters." });
    }

    const cleanRole = role === "farmer" ? "farmer" : "buyer";
    const cleanEmail = email.trim().toLowerCase();

    const [existing] = await pool.query("SELECT user_id FROM users WHERE email = ?", [cleanEmail]);
    if (existing.length > 0) {
      throw new DuplicateEmailError("An account with this email already exists.");
    }

    const passwordHash = hashPassword(password);
    // New farmers start pending admin approval; buyers are approved immediately
    const isApproved = cleanRole === "farmer" ? false : true;

    const [result] = await pool.query(
      `INSERT INTO users (name, email, password_hash, role, phone, address, city, is_approved)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        name.trim(),
        cleanEmail,
        passwordHash,
        cleanRole,
        (phone || "").trim(),
        (address || "").trim(),
        (city || "Banur, Punjab").trim(),
        isApproved,
      ]
    );

    const user = {
      user_id: result.insertId,
      name: name.trim(),
      email: cleanEmail,
      role: cleanRole,
      phone: (phone || "").trim(),
      address: (address || "").trim(),
      city: (city || "Banur, Punjab").trim(),
      is_approved: isApproved,
    };

    res.status(201).json({
      message: isApproved
        ? "Account created successfully."
        : "Farmer account created! An admin will approve your account shortly.",
      user,
    });
  } catch (error) {
    if (error instanceof DuplicateEmailError) {
      return res.status(error.statusCode).json({ message: error.message });
    }
    console.error("Signup error:", error);
    res.status(500).json({ message: "Server error while creating account." });
  }
});

app.post("/api/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required." });
    }

    const cleanEmail = email.trim().toLowerCase();
    const [rows] = await pool.query(
      `SELECT user_id, name, email, password_hash, role, phone, address, city, is_approved
       FROM users WHERE email = ?`,
      [cleanEmail]
    );

    if (rows.length === 0 || !verifyPassword(password, rows[0].password_hash)) {
      return res.status(401).json({ message: "Invalid email or password." });
    }

    const found = rows[0];
    res.json({
      message: "Login successful.",
      user: {
        user_id: found.user_id,
        name: found.name,
        email: found.email,
        role: found.role,
        phone: found.phone,
        address: found.address,
        city: found.city,
        is_approved: Boolean(found.is_approved),
      },
    });
  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({ message: "Server error during login." });
  }
});

app.post("/api/auth/demo", async (req, res) => {
  try {
    const role = ["farmer", "admin"].includes(req.body.role) ? req.body.role : "buyer";
    const demos = {
      buyer: { email: "aarav@harvesthub.in", name: "Aarav Sharma", city: "Chandigarh" },
      farmer: { email: "harpreet@harvesthub.in", name: "Harpreet Singh", city: "Banur, Punjab" },
      admin: { email: "admin@harvesthub.in", name: "Admin Coordinator", city: "Mohali, Punjab" },
    };
    const info = demos[role];

    const [rows] = await pool.query(
      "SELECT user_id, name, email, role, phone, address, city, is_approved FROM users WHERE email = ?",
      [info.email]
    );

    if (rows.length > 0) {
      return res.json({ message: "Demo login successful.", user: rows[0] });
    }

    const passwordHash = hashPassword("password123");
    const [result] = await pool.query(
      "INSERT INTO users (name, email, password_hash, role, city, is_approved) VALUES (?, ?, ?, ?, ?, TRUE)",
      [info.name, info.email, passwordHash, role, info.city]
    );

    res.json({
      message: "Demo account ready.",
      user: {
        user_id: result.insertId,
        name: info.name,
        email: info.email,
        role,
        phone: "",
        address: "",
        city: info.city,
        is_approved: true,
      },
    });
  } catch (error) {
    console.error("Demo login error:", error);
    res.status(500).json({ message: "Server error during demo login." });
  }
});

app.put("/api/users/:id/profile", async (req, res) => {
  try {
    const userId = Number(req.params.id);
    const { name, phone, address, city } = req.body;

    if (!Number.isInteger(userId) || userId <= 0 || !name || !name.trim()) {
      return res.status(400).json({ message: "A valid user and name are required." });
    }

    const cleanName = name.trim();
    await pool.query(
      "UPDATE users SET name = ?, phone = ?, address = ?, city = ? WHERE user_id = ?",
      [cleanName, (phone || "").trim(), (address || "").trim(), (city || "").trim(), userId]
    );

    // Products store a copy of the farmer's name, so keep those listings in sync.
    await pool.query(
      "UPDATE products SET farmer_name = ? WHERE farmer_id = ?",
      [cleanName, userId]
    );

    const [rows] = await pool.query(
      "SELECT user_id, name, email, role, phone, address, city, is_approved FROM users WHERE user_id = ?",
      [userId]
    );
    if (rows.length === 0) {
      return res.status(404).json({ message: "User was not found." });
    }

    res.json({ message: "Profile updated.", user: rows[0] });
  } catch (error) {
    console.error("Profile update error:", error);
    res.status(500).json({ message: "Failed to update profile." });
  }
});

// ----------------------------------------------------------------------------
// 3. Categories & Products Routes (with Rating, Season, Pre-order filters)
// ----------------------------------------------------------------------------
app.get("/api/categories", async (req, res) => {
  try {
    const [rows] = await pool.query(
      "SELECT category_id, category_name FROM categories ORDER BY category_name ASC"
    );
    res.json(rows);
  } catch (error) {
    res.status(500).json({ message: "Failed to load categories." });
  }
});

// The marketplace uses this list to populate the farmer filter dropdown.
app.get("/api/farmers", async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT DISTINCT u.user_id, u.name
       FROM users u
       JOIN products p ON p.farmer_id = u.user_id
       WHERE u.role = 'farmer' AND u.is_approved = TRUE AND p.is_active = TRUE
       ORDER BY u.name ASC`
    );
    res.json(rows);
  } catch (error) {
    res.status(500).json({ message: "Failed to load farmers." });
  }
});

app.get("/api/products", async (req, res) => {
  try {
    const {
      search,
      category,
      farmerId,
      mode,
      month,
      hideOutOfStock,
      sort,
      includeInactive,
      farmerName,
      maxPrice,
      wishlistUserId,
      limit,
      offset,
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
      LEFT JOIN reviews r ON r.product_id = p.product_id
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
    if (farmerName && farmerName !== "All") {
      sql += " AND p.farmer_name = ?";
      params.push(farmerName);
    }
    if (maxPrice !== undefined && Number.isFinite(Number(maxPrice))) {
      sql += " AND p.price <= ?";
      params.push(Number(maxPrice));
    }
    if (wishlistUserId && Number(wishlistUserId) > 0) {
      sql += " AND EXISTS (SELECT 1 FROM wishlist w WHERE w.user_id = ? AND w.product_id = p.product_id)";
      params.push(Number(wishlistUserId));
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

    if (sort === "price_asc") {
      sql += " ORDER BY p.price ASC, p.product_id ASC";
    } else if (sort === "price_desc") {
      sql += " ORDER BY p.price DESC, p.product_id DESC";
    } else if (sort === "rating_desc") {
      sql += " ORDER BY avg_rating DESC, review_count DESC, p.product_id DESC";
    } else {
      sql += " ORDER BY p.created_at DESC, p.product_id DESC";
    }

    // Pagination is optional, so existing farmer/admin requests can still receive a plain array.
    const usePagination = limit !== undefined;
    const pageSize = Math.min(Math.max(Number.parseInt(limit, 10) || 6, 1), 30);
    const startAt = Math.max(Number.parseInt(offset, 10) || 0, 0);

    if (usePagination) {
      // Fetch one extra row to tell the frontend whether another batch exists.
      sql += " LIMIT ? OFFSET ?";
      params.push(pageSize + 1, startAt);
    }

    const [rows] = await pool.query(sql, params);

    if (usePagination) {
      const hasMore = rows.length > pageSize;
      res.json({ items: rows.slice(0, pageSize), hasMore });
      return;
    }

    res.json(rows);
  } catch (error) {
    console.error("Get products error:", error);
    res.status(500).json({ message: "Failed to load products." });
  }
});

app.get("/api/products/:id", async (req, res) => {
  try {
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
  } catch (error) {
    console.error("Get product detail error:", error);
    res.status(500).json({ message: "Failed to load product details." });
  }
});

app.post("/api/products", async (req, res) => {
  try {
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
  } catch (error) {
    console.error("Create product error:", error);
    res.status(500).json({ message: "Failed to create product listing." });
  }
});

app.put("/api/products/:id", async (req, res) => {
  try {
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
  } catch (error) {
    console.error("Update product error:", error);
    res.status(500).json({ message: "Failed to update product." });
  }
});

app.delete("/api/products/:id", async (req, res) => {
  try {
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
  } catch (error) {
    res.status(500).json({ message: "Failed to delete product." });
  }
});

// ----------------------------------------------------------------------------
// 4. Persistent Cart Routes (cart_items table)
// ----------------------------------------------------------------------------
app.get("/api/cart/:userId", async (req, res) => {
  try {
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
  } catch (error) {
    res.status(500).json({ message: "Failed to load cart." });
  }
});

app.post("/api/cart", async (req, res) => {
  try {
    const { userId, productId, quantity, isPreorder } = req.body;
    await pool.query(
      `INSERT INTO cart_items (user_id, product_id, quantity, is_preorder)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE quantity = quantity + VALUES(quantity)`,
      [Number(userId), Number(productId), Number(quantity || 1), Boolean(isPreorder)]
    );
    res.status(201).json({ message: "Added to cart." });
  } catch (error) {
    res.status(500).json({ message: "Failed to update cart." });
  }
});

app.put("/api/cart/:cartItemId", async (req, res) => {
  try {
    const qty = Number(req.body.quantity);
    if (qty <= 0) {
      await pool.query("DELETE FROM cart_items WHERE cart_item_id = ?", [Number(req.params.cartItemId)]);
      return res.json({ message: "Item removed from cart." });
    }
    await pool.query("UPDATE cart_items SET quantity = ? WHERE cart_item_id = ?", [
      qty,
      Number(req.params.cartItemId),
    ]);
    res.json({ message: "Cart updated." });
  } catch (error) {
    res.status(500).json({ message: "Failed to update cart item." });
  }
});

app.delete("/api/cart/:cartItemId", async (req, res) => {
  try {
    await pool.query("DELETE FROM cart_items WHERE cart_item_id = ?", [Number(req.params.cartItemId)]);
    res.json({ message: "Item removed." });
  } catch (error) {
    res.status(500).json({ message: "Failed to remove item." });
  }
});

// ----------------------------------------------------------------------------
// 5. Coupons & Wishlist Routes
// ----------------------------------------------------------------------------
app.post("/api/coupons/validate", async (req, res) => {
  try {
    const code = String(req.body.code || "").trim().toUpperCase();
    const [rows] = await pool.query(
      "SELECT code, discount_percent FROM coupons WHERE code = ? AND is_active = TRUE",
      [code]
    );
    if (rows.length === 0) {
      return res.status(404).json({ message: "Invalid or expired coupon code." });
    }
    res.json(rows[0]);
  } catch (error) {
    res.status(500).json({ message: "Failed to validate coupon." });
  }
});

app.get("/api/wishlist/:userId", async (req, res) => {
  try {
    const [rows] = await pool.query(
      "SELECT product_id FROM wishlist WHERE user_id = ?",
      [Number(req.params.userId)]
    );
    res.json(rows.map((r) => r.product_id));
  } catch (error) {
    res.status(500).json({ message: "Failed to load wishlist." });
  }
});

app.post("/api/wishlist/toggle", async (req, res) => {
  try {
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
  } catch (error) {
    res.status(500).json({ message: "Failed to update wishlist." });
  }
});

// ----------------------------------------------------------------------------
// 6. Orders, Payments & File I/O Text Receipt Generation
// ----------------------------------------------------------------------------
app.get("/api/orders", async (req, res) => {
  try {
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
  } catch (error) {
    console.error("Get orders error:", error);
    res.status(500).json({ message: "Failed to load orders." });
  }
});

app.post("/api/orders", async (req, res) => {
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

    // Check optional coupon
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

    // Clear matching cart items from persistent cart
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

    // Notifications for buyer and farmers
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
    if (error instanceof InsufficientStockError) {
      return res.status(error.statusCode).json({ message: error.message });
    }
    console.error("Create order error:", error);
    res.status(400).json({ message: error.message || "Failed to place order." });
  } finally {
    connection.release();
  }
});

app.patch("/api/orders/:id/status", async (req, res) => {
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

    // Restore stock in a transaction when cancelling a regular active order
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
    res.status(400).json({ message: error.message || "Failed to update order status." });
  } finally {
    connection.release();
  }
});

// ----------------------------------------------------------------------------
// 7. Reviews Route (Allowed only after DELIVERED, one per order_item)
// ----------------------------------------------------------------------------
app.post("/api/reviews", async (req, res) => {
  try {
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

    await pool.query(
      `INSERT INTO reviews (order_item_id, product_id, farmer_id, buyer_id, rating, comment)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [item.order_item_id, item.product_id, item.farmer_id, Number(buyerId), numRating, (comment || "").trim()]
    );

    await createNotification(
      pool,
      item.farmer_id,
      `You received a ${numRating}/5 review on ${item.product_name}!`
    );

    res.status(201).json({ message: "Thank you for your review!" });
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ message: "You already reviewed this item." });
    }
    console.error("Review error:", error);
    res.status(500).json({ message: "Failed to submit review." });
  }
});

// ----------------------------------------------------------------------------
// 8. Farmer Dashboard Stats (GROUP BY, SUM, ORDER BY ... LIMIT)
// ----------------------------------------------------------------------------
app.get("/api/farmer/stats", async (req, res) => {
  try {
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

    const [summaryRows] = await pool.query(
      `SELECT
         COUNT(DISTINCT p.product_id) AS totalListings,
         COUNT(DISTINCT CASE WHEN p.is_active = TRUE THEN p.product_id END) AS activeListings,
         COUNT(DISTINCT o.order_id) AS totalOrders,
         COUNT(DISTINCT CASE WHEN o.order_status IN ('PLACED', 'PREORDERED') THEN o.order_id END) AS pendingOrders,
         COALESCE(SUM(CASE WHEN o.order_status != 'CANCELLED' THEN oi.quantity ELSE 0 END), 0) AS totalUnitsOrdered
       FROM products p
       LEFT JOIN order_items oi ON oi.product_id = p.product_id
       LEFT JOIN orders o ON o.order_id = oi.order_id
       WHERE p.farmer_id = ?`,
      [farmerId]
    );

    const [reviewRows] = await pool.query(
      `SELECT COALESCE(ROUND(AVG(rating), 1), 0) AS averageRating,
              COUNT(*) AS reviewCount
       FROM reviews
       WHERE farmer_id = ?`,
      [farmerId]
    );

    const [monthRevenueRows] = await pool.query(
      `SELECT COALESCE(SUM(oi.subtotal), 0) AS monthlyRevenue
       FROM order_items oi
       JOIN orders o ON o.order_id = oi.order_id
       JOIN products p ON p.product_id = oi.product_id
       WHERE p.farmer_id = ?
         AND o.order_status != 'CANCELLED'
         AND YEAR(o.order_date) = YEAR(CURDATE())
         AND MONTH(o.order_date) = MONTH(CURDATE())`,
      [farmerId]
    );

    const summary = summaryRows[0] || {};
    const reviewSummary = reviewRows[0] || {};

    res.json({
      totalRevenue: Number(revenueRows[0].totalRevenue || 0),
      monthlyRevenue: Number(monthRevenueRows[0].monthlyRevenue || 0),
      totalListings: Number(summary.totalListings || 0),
      activeListings: Number(summary.activeListings || 0),
      totalOrders: Number(summary.totalOrders || 0),
      pendingOrders: Number(summary.pendingOrders || 0),
      totalUnitsOrdered: Number(summary.totalUnitsOrdered || 0),
      averageRating: Number(reviewSummary.averageRating || 0),
      reviewCount: Number(reviewSummary.reviewCount || 0),
      statusCounts,
      topProducts,
      lowStockProducts,
    });
  } catch (error) {
    console.error("Farmer stats error:", error);
    res.status(500).json({ message: "Failed to load farmer statistics." });
  }
});

// ----------------------------------------------------------------------------
// 9. Notifications Routes
// ----------------------------------------------------------------------------
app.get("/api/notifications/:userId", async (req, res) => {
  try {
    const [rows] = await pool.query(
      "SELECT notification_id, message, is_read, created_at FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 20",
      [Number(req.params.userId)]
    );
    res.json(rows);
  } catch (error) {
    res.status(500).json({ message: "Failed to load notifications." });
  }
});

app.patch("/api/notifications/:userId/read", async (req, res) => {
  try {
    await pool.query("UPDATE notifications SET is_read = TRUE WHERE user_id = ?", [
      Number(req.params.userId),
    ]);
    res.json({ message: "Notifications marked as read." });
  } catch (error) {
    res.status(500).json({ message: "Failed to update notifications." });
  }
});

// ----------------------------------------------------------------------------
// 10. Admin Routes (Approve Farmers, Remove Listings, Platform Reports)
// ----------------------------------------------------------------------------
app.get("/api/admin/overview", async (req, res) => {
  try {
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
  } catch (error) {
    console.error("Admin overview error:", error);
    res.status(500).json({ message: "Failed to load admin overview." });
  }
});

app.patch("/api/admin/farmers/:id/approve", async (req, res) => {
  try {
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
  } catch (error) {
    res.status(500).json({ message: "Failed to update farmer status." });
  }
});

if (require.main === module) {
  const PORT = process.env.PORT || 5000;
  app.listen(PORT, () => {
    console.log(`Harvest Hub API running at http://localhost:${PORT}`);
  });
}

module.exports = {
  app,
  hashPassword,
  verifyPassword,
  roundMoney,
  calculateDiscount,
  InsufficientStockError,
  DuplicateEmailError,
};

// ============================================================================
// Authentication, User Profile & Notifications Routes
// ============================================================================

const express = require("express");
const pool = require("../db");
const {
  DuplicateEmailError,
  hashPassword,
  verifyPassword,
  asyncHandler,
} = require("../utils/helpers");

const router = express.Router();

router.post(
  "/auth/signup",
  asyncHandler(async (req, res) => {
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
  })
);

router.post(
  "/auth/login",
  asyncHandler(async (req, res) => {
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
  })
);

router.post(
  "/auth/demo",
  asyncHandler(async (req, res) => {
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
  })
);

router.put(
  "/users/:id/profile",
  asyncHandler(async (req, res) => {
    const userId = Number(req.params.id);
    const { phone, address, city } = req.body;

    await pool.query(
      "UPDATE users SET phone = ?, address = ?, city = ? WHERE user_id = ?",
      [(phone || "").trim(), (address || "").trim(), (city || "").trim(), userId]
    );

    const [rows] = await pool.query(
      "SELECT user_id, name, email, role, phone, address, city, is_approved FROM users WHERE user_id = ?",
      [userId]
    );
    res.json({ message: "Profile updated.", user: rows[0] });
  })
);

router.get(
  "/notifications/:userId",
  asyncHandler(async (req, res) => {
    const [rows] = await pool.query(
      "SELECT notification_id, message, is_read, created_at FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 20",
      [Number(req.params.userId)]
    );
    res.json(rows);
  })
);

router.patch(
  "/notifications/:userId/read",
  asyncHandler(async (req, res) => {
    await pool.query("UPDATE notifications SET is_read = TRUE WHERE user_id = ?", [
      Number(req.params.userId),
    ]);
    res.json({ message: "Notifications marked as read." });
  })
);

module.exports = router;

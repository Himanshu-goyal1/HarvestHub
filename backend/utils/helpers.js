// ============================================================================
// Harvest Hub — Shared Error Classes, Money/Password Helpers & Async Wrapper
// ============================================================================

const crypto = require("node:crypto");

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

// Forwards async route errors to Express global error handler without repetitive try/catch
const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

module.exports = {
  InsufficientStockError,
  DuplicateEmailError,
  roundMoney,
  calculateDiscount,
  hashPassword,
  verifyPassword,
  createNotification,
  asyncHandler,
};

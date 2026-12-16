// ============================================================================
// Harvest Hub — Backend Unit Tests (using Node.js built-in test runner)
// Run with: npm test
// ============================================================================

const test = require("node:test");
const assert = require("node:assert/strict");
const {
  hashPassword,
  verifyPassword,
  roundMoney,
  calculateDiscount,
  InsufficientStockError,
  DuplicateEmailError,
} = require("../server");

test("PBKDF2 salted password hashing verifies valid passwords and rejects wrong ones", () => {
  const stored = hashPassword("mySecret123");
  assert.ok(stored.includes(":"), "Stored hash should include salt:hash");
  assert.equal(verifyPassword("mySecret123", stored), true);
  assert.equal(verifyPassword("wrongPassword", stored), false);
});

test("roundMoney avoids floating-point precision glitches", () => {
  assert.equal(roundMoney(0.1 + 0.2), 0.3);
  assert.equal(roundMoney(3 * 19.99), 59.97);
});

test("calculateDiscount computes percentage discount accurately", () => {
  assert.equal(calculateDiscount(500, 10), 50);
  assert.equal(calculateDiscount(99, 20), 19.8);
});

test("Custom error classes expose clear names and HTTP status codes", () => {
  const stockErr = new InsufficientStockError("Only 3 kg left");
  assert.equal(stockErr.name, "InsufficientStockError");
  assert.equal(stockErr.statusCode, 400);

  const dupErr = new DuplicateEmailError("Email already registered");
  assert.equal(dupErr.name, "DuplicateEmailError");
  assert.equal(dupErr.statusCode, 409);
});

// ============================================================================
// Unit Tests for Pure Formatter & Validation Helpers
// Run with: npm test (uses Node's built-in test runner)
// ============================================================================

import test from "node:test";
import assert from "node:assert/strict";
import { formatRupees, getStockBadge, validateEmail } from "./formatters.js";

test("formatRupees formats numbers in INR with 2 decimal places", () => {
  assert.equal(formatRupees(1250), "₹1,250.00");
  assert.equal(formatRupees("45.5"), "₹45.50");
  assert.equal(formatRupees("invalid"), "₹0.00");
});

test("getStockBadge returns correct status label based on quantity", () => {
  assert.equal(getStockBadge(0).label, "Out of Stock");
  assert.equal(getStockBadge(10).label, "Low Stock");
  assert.equal(getStockBadge(50).label, "In Stock");
});

test("validateEmail checks basic email structure", () => {
  assert.equal(validateEmail("harpreet@harvesthub.in"), true);
  assert.equal(validateEmail("not-an-email"), false);
  assert.equal(validateEmail(""), false);
});

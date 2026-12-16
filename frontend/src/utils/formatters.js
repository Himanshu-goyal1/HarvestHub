// ============================================================================
// Simple Formatting & Validation Helpers (Pure Functions)
// ============================================================================

export function formatRupees(amount) {
  const num = Number(amount);
  if (!Number.isFinite(num)) return "₹0.00";
  return `₹${num.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatDate(dateString) {
  if (!dateString) return "—";
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function getStockBadge(quantity) {
  const qty = Number(quantity);
  if (qty <= 0) return { label: "Out of Stock", color: "bg-red-100 text-rust border-red-200" };
  if (qty < 25) return { label: "Low Stock", color: "bg-amber-100 text-amber-800 border-amber-200" };
  return { label: "In Stock", color: "bg-emerald-100 text-forest border-emerald-200" };
}

export function validateEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || "").trim());
}

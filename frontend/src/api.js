// ============================================================================
// Harvest Hub — Frontend API Client (Fetch + Async/Await)
// ============================================================================

const BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

async function request(path, options = {}) {
  const response = await fetch(`${BASE_URL}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.message || "Something went wrong. Please try again.");
  }
  return data;
}

export const api = {
  // Auth & Profile
  signup: (payload) =>
    request("/auth/signup", { method: "POST", body: JSON.stringify(payload) }),
  login: (payload) =>
    request("/auth/login", { method: "POST", body: JSON.stringify(payload) }),
  demoLogin: (role) =>
    request("/auth/demo", { method: "POST", body: JSON.stringify({ role }) }),
  updateProfile: (userId, payload) =>
    request(`/users/${userId}/profile`, { method: "PUT", body: JSON.stringify(payload) }),

  // Categories, farmers & products
  getCategories: () => request("/categories"),
  getFarmers: () => request("/farmers"),
  getProducts: (params = {}) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, val]) => {
      if (val !== undefined && val !== null && val !== "" && val !== "All") {
        query.set(key, String(val));
      }
    });
    const qs = query.toString();
    return request(`/products${qs ? `?${qs}` : ""}`);
  },
  getProductById: (id) => request(`/products/${id}`),
  createProduct: (payload) =>
    request("/products", { method: "POST", body: JSON.stringify(payload) }),
  updateProduct: (id, payload) =>
    request(`/products/${id}`, { method: "PUT", body: JSON.stringify(payload) }),
  deleteProduct: (id) => request(`/products/${id}`, { method: "DELETE" }),

  // Persistent Cart
  getCart: (userId) => request(`/cart/${userId}`),
  addCartItem: (payload) =>
    request("/cart", { method: "POST", body: JSON.stringify(payload) }),
  updateCartItem: (cartItemId, quantity) =>
    request(`/cart/${cartItemId}`, { method: "PUT", body: JSON.stringify({ quantity }) }),
  deleteCartItem: (cartItemId) =>
    request(`/cart/${cartItemId}`, { method: "DELETE" }),

  // Coupons & Wishlist
  validateCoupon: (code) =>
    request("/coupons/validate", { method: "POST", body: JSON.stringify({ code }) }),
  getWishlist: (userId) => request(`/wishlist/${userId}`),
  toggleWishlist: (userId, productId) =>
    request("/wishlist/toggle", {
      method: "POST",
      body: JSON.stringify({ userId, productId }),
    }),

  // Orders & Reviews
  getOrders: (params = {}) => {
    const query = new URLSearchParams();
    if (params.buyerId) query.set("buyerId", params.buyerId);
    if (params.farmerId) query.set("farmerId", params.farmerId);
    const qs = query.toString();
    return request(`/orders${qs ? `?${qs}` : ""}`);
  },
  placeOrder: (payload) =>
    request("/orders", { method: "POST", body: JSON.stringify(payload) }),
  updateOrderStatus: (orderId, status) =>
    request(`/orders/${orderId}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }),
  submitReview: (payload) =>
    request("/reviews", { method: "POST", body: JSON.stringify(payload) }),

  // Farmer Stats
  getFarmerStats: (farmerId) => request(`/farmer/stats?farmerId=${farmerId}`),

  // Notifications
  getNotifications: (userId) => request(`/notifications/${userId}`),
  markNotificationsRead: (userId) =>
    request(`/notifications/${userId}/read`, { method: "PATCH" }),

  // Admin
  getAdminOverview: () => request("/admin/overview"),
  approveFarmer: (farmerId, isApproved) =>
    request(`/admin/farmers/${farmerId}/approve`, {
      method: "PATCH",
      body: JSON.stringify({ isApproved }),
    }),
};

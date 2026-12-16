import { useCallback, useEffect, useState } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  AlertTriangle,
  IndianRupee,
  TrendingUp,
  Star,
  Package,
  ShoppingBag,
} from "lucide-react";
import { api } from "../api";
import { useAuth } from "../context/AuthContext";
import Modal from "../components/Modal";
import { formatDate, formatRupees, getStockBadge } from "../utils/formatters";

function MetricCard({ label, value, note, Icon }) {
  return (
    <article className="bg-white border border-line rounded-2xl p-5">
      <div className="flex items-center justify-between gap-3 text-xs font-semibold text-ink/60">
        <span>{label}</span>
        <Icon className="w-4 h-4 text-forest" />
      </div>
      <p className="text-2xl font-mono font-bold text-forest mt-2">{value}</p>
      {note && <p className="text-xs text-ink/55 mt-1">{note}</p>}
    </article>
  );
}

const EMPTY_FORM = {
  productName: "",
  description: "",
  categoryId: 1,
  price: "",
  quantity: "",
  unit: "kg",
  grade: "Grade A",
  isOrganic: false,
  harvestDate: "",
  availableFrom: "",
};

export default function FarmerDashboard({ showToast }) {
  const { user } = useAuth();

  const [activeTab, setActiveTab] = useState("overview");
  const [listings, setListings] = useState([]);
  const [orders, setOrders] = useState([]);
  const [categories, setCategories] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const [prodData, orderData, catData, statsData] = await Promise.all([
        api.getProducts({ farmerId: user.user_id, includeInactive: true }),
        api.getOrders({ farmerId: user.user_id }),
        api.getCategories(),
        api.getFarmerStats(user.user_id),
      ]);
      setListings(prodData);
      setOrders(orderData);
      setCategories(catData);
      setStats(statsData);
    } catch (err) {
      if (showToast) showToast(err.message, "error");
    } finally {
      setLoading(false);
    }
  }, [user.user_id, showToast]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  function openAddModal() {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, categoryId: categories[0]?.category_id || 1 });
    setFormOpen(true);
  }

  function openEditModal(p) {
    setEditingId(p.product_id);
    setForm({
      productName: p.product_name,
      description: p.description || "",
      categoryId: p.category_id,
      price: String(p.price),
      quantity: String(p.quantity),
      unit: p.unit || "kg",
      grade: p.grade || "Grade A",
      isOrganic: Boolean(p.is_organic),
      harvestDate: p.harvest_date ? p.harvest_date.slice(0, 10) : "",
      availableFrom: p.available_from ? p.available_from.slice(0, 10) : "",
    });
    setFormOpen(true);
  }

  async function handleSaveProduct(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        categoryId: Number(form.categoryId),
        farmerId: user.user_id,
        farmerName: user.name,
        price: Number(form.price),
        quantity: Number(form.quantity),
      };
      if (editingId) {
        await api.updateProduct(editingId, payload);
        if (showToast) showToast("Listing updated!");
      } else {
        await api.createProduct(payload);
        if (showToast) showToast("Crop published!");
      }
      setFormOpen(false);
      loadDashboard();
    } catch (err) {
      if (showToast) showToast(err.message, "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteProduct(productId) {
    try {
      const res = await api.deleteProduct(productId);
      if (showToast) showToast(res.message);
      loadDashboard();
    } catch (err) {
      if (showToast) showToast(err.message, "error");
    }
  }

  async function handleStatusChange(orderId, status) {
    try {
      await api.updateOrderStatus(orderId, status);
      if (showToast) showToast(`Order #${orderId} updated to ${status}.`);
      loadDashboard();
    } catch (err) {
      if (showToast) showToast(err.message, "error");
    }
  }

  return (
    <main className="max-w-6xl mx-auto px-4 py-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-3xl font-display font-bold text-ink">Farmer Studio</h1>
          <p className="text-sm text-ink/70 mt-1">
            Welcome, {user.name} ({user.city})
            {!user.is_approved && (
              <span className="ml-2 text-xs font-semibold text-rust bg-red-50 px-2 py-0.5 rounded">
                Pending Admin Approval
              </span>
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-forest text-paper font-semibold text-sm hover:bg-leaf"
        >
          <Plus className="w-4 h-4" /> Add New Crop
        </button>
      </div>

      {/* Tabs */}
      <div role="tablist" className="flex items-center gap-2 border-b border-line mb-6">
        {[
          { id: "overview", label: "Overview" },
          { id: "listings", label: `My Listings (${listings.length})` },
          { id: "orders", label: `Incoming Orders (${orders.length})` },
        ].map((tab) => (
          <button
            key={tab.id}
            role="tab"
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2.5 text-sm font-semibold border-b-2 ${
              activeTab === tab.id ? "border-forest text-forest" : "border-transparent text-ink/60"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="h-40 bg-white border border-line rounded-2xl animate-pulse" />
      ) : (
        <>
          {activeTab === "overview" && stats && (
            <section className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <MetricCard
                  label="TOTAL ORDER VALUE"
                  value={formatRupees(stats.totalRevenue)}
                  note="Before discounts, excludes cancelled orders"
                  Icon={IndianRupee}
                />
                <MetricCard
                  label="THIS MONTH"
                  value={formatRupees(stats.monthlyRevenue)}
                  note="Non-cancelled order value this month"
                  Icon={TrendingUp}
                />
                <MetricCard
                  label="TOTAL ORDERS"
                  value={stats.totalOrders}
                  note={`${stats.pendingOrders} waiting for action`}
                  Icon={ShoppingBag}
                />
                <MetricCard
                  label="ACTIVE LISTINGS"
                  value={`${stats.activeListings} / ${stats.totalListings}`}
                  note="Active crops out of all listings"
                  Icon={Package}
                />
                <MetricCard
                  label="UNITS ORDERED"
                  value={stats.totalUnitsOrdered}
                  note="Across all non-cancelled orders"
                  Icon={TrendingUp}
                />
                <MetricCard
                  label="FARMER RATING"
                  value={`${Number(stats.averageRating).toFixed(1)} / 5`}
                  note={`${stats.reviewCount} customer reviews`}
                  Icon={Star}
                />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <article className="bg-white border border-line rounded-2xl p-5">
                  <h2 className="font-display font-bold text-lg mb-3">Orders by Status</h2>
                  {stats.statusCounts.length === 0 ? (
                    <p className="text-sm text-ink/60">You have not received any orders yet.</p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {stats.statusCounts.map((status) => (
                        <span
                          key={status.order_status}
                          className="text-xs font-mono px-3 py-2 rounded-xl bg-paper border border-line"
                        >
                          {status.order_status}: {status.orderCount}
                        </span>
                      ))}
                    </div>
                  )}
                  <p className="text-xs text-ink/55 mt-4">
                    Update an order's status from the Incoming Orders tab.
                  </p>
                </article>

                <article className="bg-white border border-line rounded-2xl p-5">
                  <div className="flex items-center justify-between gap-3 mb-3">
                    <h2 className="font-display font-bold text-lg">Low Stock Alerts</h2>
                    <AlertTriangle className="w-4 h-4 text-rust" />
                  </div>
                  {stats.lowStockProducts.length === 0 ? (
                    <p className="text-sm text-leaf font-medium">All active crops are well stocked.</p>
                  ) : (
                    <ul className="space-y-2">
                      {stats.lowStockProducts.map((product) => (
                        <li key={product.product_id} className="flex justify-between gap-3 text-sm">
                          <span className="font-medium">{product.product_name}</span>
                          <span className="text-rust font-semibold whitespace-nowrap">
                            {product.quantity} {product.unit} left
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </article>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <article className="bg-white border border-line rounded-2xl p-6">
                  <div className="flex items-center gap-2 mb-4">
                    <TrendingUp className="w-4 h-4 text-forest" />
                    <h2 className="text-lg font-display font-bold">Top Selling Products</h2>
                  </div>
                  {stats.topProducts.length === 0 ? (
                    <p className="text-sm text-ink/60">No sales recorded yet.</p>
                  ) : (
                    <div className="space-y-2">
                      {stats.topProducts.map((product) => (
                        <div key={product.product_id} className="flex justify-between gap-3 text-sm p-3 rounded-xl bg-paper border border-line">
                          <span className="font-semibold">{product.product_name}</span>
                          <span className="font-mono text-forest text-right">
                            {product.totalSold} sold • {formatRupees(product.revenue)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </article>

                <article className="bg-white border border-line rounded-2xl p-6">
                  <h2 className="text-lg font-display font-bold mb-4">Orders Needing Attention</h2>
                  {orders.filter((order) => ["PLACED", "PREORDERED"].includes(order.order_status)).length === 0 ? (
                    <p className="text-sm text-ink/60">No new orders are waiting for a response.</p>
                  ) : (
                    <div className="space-y-3">
                      {orders
                        .filter((order) => ["PLACED", "PREORDERED"].includes(order.order_status))
                        .slice(0, 4)
                        .map((order) => (
                          <div key={order.order_id} className="flex justify-between items-center gap-3 text-sm border-b border-line/70 pb-2 last:border-0">
                            <div>
                              <p className="font-semibold">Order #{order.order_id}</p>
                              <p className="text-xs text-ink/60">{order.buyer_name} • {order.order_status}</p>
                            </div>
                            <span className="font-mono text-forest whitespace-nowrap">
                              {formatRupees(order.total_amount)}
                            </span>
                          </div>
                        ))}
                    </div>
                  )}
                </article>
              </div>
            </section>
          )}

          {activeTab === "listings" && (
            <section className="space-y-3">
              {listings.map((item) => {
                const badge = getStockBadge(item.quantity);
                return (
                  <article key={item.product_id} className="bg-white border border-line rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-lg font-display font-bold">{item.product_name}</h2>
                        <span className={`text-xs px-2 py-0.5 rounded-full border ${badge.color}`}>{badge.label}</span>
                        {item.available_from && (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                            Pre-Order from {formatDate(item.available_from)}
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-ink/70 mt-1">
                        {formatRupees(item.price)} / {item.unit} • {item.quantity} {item.unit} in stock
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEditModal(item)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-line text-xs font-semibold"
                      >
                        <Pencil className="w-3.5 h-3.5" /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteProduct(item.product_id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-red-200 text-rust text-xs font-semibold"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Delete
                      </button>
                    </div>
                  </article>
                );
              })}
            </section>
          )}

          {activeTab === "orders" && (
            <section className="space-y-3">
              {orders.map((order) => (
                <article key={order.order_id} className="bg-white border border-line rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-mono text-ink/60">
                      ORDER #{order.order_id} • {formatDate(order.order_date)} • {order.payment_method}
                    </p>
                    <p className="font-semibold text-sm mt-1">
                      Buyer: {order.buyer_name} ({order.delivery_address})
                    </p>
                    <p className="text-xs text-ink/70 mt-0.5">
                      {order.items.map((i) => `${i.product_name} (${i.quantity} ${i.unit})`).join(", ")}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="font-mono font-bold text-forest">{formatRupees(order.total_amount)}</span>
                    <select
                      aria-label={`Order #${order.order_id} status`}
                      value={order.order_status}
                      onChange={(e) => handleStatusChange(order.order_id, e.target.value)}
                      className="px-3 py-1.5 rounded-xl border border-line bg-paper text-xs font-semibold"
                    >
                      {["PLACED", "PREORDERED", "CONFIRMED", "SHIPPED", "DELIVERED", "CANCELLED"].map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </div>
                </article>
              ))}
            </section>
          )}
        </>
      )}

      {/* Add/Edit Crop Modal */}
      <Modal isOpen={formOpen} title={editingId ? "Edit Crop" : "Add New Crop"} onClose={() => setFormOpen(false)}>
        <form onSubmit={handleSaveProduct} className="space-y-3">
          <input
            type="text"
            required
            placeholder="Crop Name"
            value={form.productName}
            onChange={(e) => setForm({ ...form, productName: e.target.value })}
            className="w-full px-3 py-2 rounded-xl border border-line text-sm"
          />

          <div className="grid grid-cols-2 gap-3">
            <select
              value={form.categoryId}
              onChange={(e) => setForm({ ...form, categoryId: Number(e.target.value) })}
              className="px-3 py-2 rounded-xl border border-line text-sm bg-white"
            >
              {categories.map((c) => (
                <option key={c.category_id} value={c.category_id}>{c.category_name}</option>
              ))}
            </select>
            <select
              value={form.unit}
              onChange={(e) => setForm({ ...form, unit: e.target.value })}
              className="px-3 py-2 rounded-xl border border-line text-sm bg-white"
            >
              <option value="kg">kg</option>
              <option value="dozen">dozen</option>
              <option value="quintal">quintal</option>
              <option value="crate">crate</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <input
              type="number"
              required
              min="1"
              placeholder="Price (₹)"
              value={form.price}
              onChange={(e) => setForm({ ...form, price: e.target.value })}
              className="px-3 py-2 rounded-xl border border-line text-sm"
            />
            <input
              type="number"
              required
              min="0"
              placeholder="Stock Qty"
              value={form.quantity}
              onChange={(e) => setForm({ ...form, quantity: e.target.value })}
              className="px-3 py-2 rounded-xl border border-line text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block font-semibold mb-1">Harvest Date</label>
              <input
                type="date"
                value={form.harvestDate}
                onChange={(e) => setForm({ ...form, harvestDate: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-line text-sm"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Pre-Order Available From</label>
              <input
                type="date"
                value={form.availableFrom}
                onChange={(e) => setForm({ ...form, availableFrom: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-line text-sm"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-semibold">
            <input
              type="checkbox"
              checked={form.isOrganic}
              onChange={(e) => setForm({ ...form, isOrganic: e.target.checked })}
            />
            Certified Organic Produce
          </label>

          <textarea
            rows="2"
            placeholder="Description"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="w-full px-3 py-2 rounded-xl border border-line text-sm"
          />

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setFormOpen(false)} className="px-4 py-2 rounded-xl border border-line text-sm">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="px-5 py-2 rounded-xl bg-forest text-paper text-sm font-semibold">
              {saving ? "Saving..." : "Save"}
            </button>
          </div>
        </form>
      </Modal>
    </main>
  );
}

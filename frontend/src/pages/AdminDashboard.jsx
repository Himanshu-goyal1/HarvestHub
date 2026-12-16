import { useCallback, useEffect, useState } from "react";
import { CheckCircle, Trash2, Users, IndianRupee, Package } from "lucide-react";
import { api } from "../api";
import { formatRupees } from "../utils/formatters";

export default function AdminDashboard({ showToast }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getAdminOverview();
      setData(res);
    } catch (err) {
      if (showToast) showToast(err.message, "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  async function handleToggleApprove(farmerId, currentStatus) {
    try {
      await api.approveFarmer(farmerId, !currentStatus);
      if (showToast) showToast(!currentStatus ? "Farmer approved!" : "Farmer approval paused.");
      loadOverview();
    } catch (err) {
      if (showToast) showToast(err.message, "error");
    }
  }

  async function handleRemoveListing(productId) {
    try {
      const res = await api.deleteProduct(productId);
      if (showToast) showToast(res.message);
      loadOverview();
    } catch (err) {
      if (showToast) showToast(err.message, "error");
    }
  }

  if (loading || !data) {
    return (
      <main className="max-w-6xl mx-auto px-4 py-8">
        <div className="h-40 bg-white border border-line rounded-2xl animate-pulse" />
      </main>
    );
  }

  return (
    <main className="max-w-6xl mx-auto px-4 py-8 space-y-8">
      <div>
        <h1 className="text-3xl font-display font-bold text-ink">Admin Console</h1>
        <p className="text-sm text-ink/70 mt-1">
          Approve farmers, moderate crop listings, and monitor platform reports.
        </p>
      </div>

      {/* Platform Report KPIs */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-line rounded-2xl p-5">
          <div className="flex justify-between text-xs font-semibold text-ink/60">
            <span>PLATFORM REVENUE</span>
            <IndianRupee className="w-4 h-4 text-forest" />
          </div>
          <p className="text-2xl font-mono font-bold text-forest mt-2">
            {formatRupees(data.report.platformRevenue)}
          </p>
        </div>
        <div className="bg-white border border-line rounded-2xl p-5">
          <div className="flex justify-between text-xs font-semibold text-ink/60">
            <span>USERS</span>
            <Users className="w-4 h-4 text-leaf" />
          </div>
          <p className="text-2xl font-mono font-bold mt-2">
            {data.report.totalFarmers} Farmers • {data.report.totalBuyers} Buyers
          </p>
        </div>
        <div className="bg-white border border-line rounded-2xl p-5">
          <div className="flex justify-between text-xs font-semibold text-ink/60">
            <span>TOTAL ORDERS</span>
            <Package className="w-4 h-4 text-harvest" />
          </div>
          <p className="text-2xl font-mono font-bold mt-2">{data.report.totalOrders}</p>
        </div>
      </section>

      {/* Farmer Approvals */}
      <section className="bg-white border border-line rounded-2xl p-6">
        <h2 className="text-lg font-display font-bold mb-4">Farmer Accounts</h2>
        <div className="space-y-3">
          {data.farmers.map((f) => (
            <div
              key={f.user_id}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl border border-line bg-paper/40"
            >
              <div>
                <p className="font-semibold text-sm">{f.name}</p>
                <p className="text-xs text-ink/65">{f.email} • {f.city}</p>
              </div>
              <button
                type="button"
                onClick={() => handleToggleApprove(f.user_id, f.is_approved)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold ${
                  f.is_approved
                    ? "bg-emerald-100 text-forest border border-emerald-200"
                    : "bg-harvest text-ink"
                }`}
              >
                <CheckCircle className="w-3.5 h-3.5" />
                {f.is_approved ? "Approved (Click to Pause)" : "Approve Farmer"}
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* All Listings Moderation */}
      <section className="bg-white border border-line rounded-2xl p-6">
        <h2 className="text-lg font-display font-bold mb-4">Marketplace Listings</h2>
        <div className="space-y-2.5">
          {data.products.map((p) => (
            <div
              key={p.product_id}
              className="flex items-center justify-between gap-3 p-3 rounded-xl border border-line"
            >
              <div>
                <p className="font-semibold text-sm">
                  {p.product_name}{" "}
                  {!p.is_active && <span className="text-xs text-rust">(Archived)</span>}
                </p>
                <p className="text-xs text-ink/65">
                  {p.category_name} • by {p.farmer_name} • {formatRupees(p.price)} / {p.unit}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleRemoveListing(p.product_id)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-red-200 text-rust text-xs font-semibold hover:bg-red-50"
              >
                <Trash2 className="w-3.5 h-3.5" /> Remove
              </button>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}

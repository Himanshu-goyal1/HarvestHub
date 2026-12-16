import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, MapPin, Package, ShoppingBag, Star, UserRound } from "lucide-react";
import { api } from "../api";
import { useAuth } from "../context/AuthContext";
import { formatRupees } from "../utils/formatters";

function ProfileMetric({ label, value, note, Icon }) {
  return (
    <article className="bg-white border border-line rounded-2xl p-4">
      <div className="flex items-center justify-between text-xs font-semibold text-ink/60">
        <span>{label}</span>
        <Icon className="w-4 h-4 text-forest" />
      </div>
      <p className="text-xl font-mono font-bold text-forest mt-2">{value}</p>
      {note && <p className="text-xs text-ink/55 mt-1">{note}</p>}
    </article>
  );
}

export default function Profile({ showToast }) {
  const { user, loginUser } = useAuth();
  const [name, setName] = useState(user?.name || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [address, setAddress] = useState(user?.address || "");
  const [city, setCity] = useState(user?.city || "");
  const [saving, setSaving] = useState(false);
  const [overview, setOverview] = useState(null);
  const [overviewLoading, setOverviewLoading] = useState(true);

  useEffect(() => {
    setName(user?.name || "");
    setPhone(user?.phone || "");
    setAddress(user?.address || "");
    setCity(user?.city || "");
  }, [user]);

  // Show information relevant to the account's role without adding new database tables.
  useEffect(() => {
    let active = true;
    setOverviewLoading(true);

    const loadOverview = user.role === "farmer"
      ? api.getFarmerStats(user.user_id)
      : user.role === "buyer"
        ? Promise.all([
            api.getOrders({ buyerId: user.user_id }),
            api.getWishlist(user.user_id),
          ]).then(([orders, wishlist]) => ({ orders, wishlist }))
        : Promise.resolve(null);

    loadOverview
      .then((data) => {
        if (active) setOverview(data);
      })
      .catch((error) => {
        if (active && showToast) showToast(error.message, "error");
      })
      .finally(() => {
        if (active) setOverviewLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user.role, user.user_id, showToast]);

  const profileCompletion = useMemo(() => {
    const fields = [name, user.email, phone, address, city];
    const completed = fields.filter((value) => String(value || "").trim()).length;
    return Math.round((completed / fields.length) * 100);
  }, [name, user.email, phone, address, city]);

  async function handleSave(event) {
    event.preventDefault();
    if (!name.trim()) {
      if (showToast) showToast("Please enter your name.", "error");
      return;
    }

    setSaving(true);
    try {
      const data = await api.updateProfile(user.user_id, {
        name,
        phone,
        address,
        city,
      });
      loginUser(data.user);
      if (showToast) showToast("Profile updated successfully.");
    } catch (error) {
      if (showToast) showToast(error.message, "error");
    } finally {
      setSaving(false);
    }
  }

  const isFarmer = user.role === "farmer";
  const buyerOrders = overview?.orders || [];
  const buyerSpend = buyerOrders
    .filter((order) => order.order_status !== "CANCELLED")
    .reduce((sum, order) => sum + Number(order.total_amount || 0), 0);

  return (
    <main className="max-w-5xl mx-auto px-4 py-8 space-y-6">
      <section className="bg-forest text-paper rounded-3xl p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div>
            <p className="text-xs uppercase tracking-widest text-harvest font-semibold mb-2">
              {isFarmer ? "Farmer account" : user.role === "buyer" ? "Buyer account" : "Administrator account"}
            </p>
            <h1 className="text-3xl font-display font-bold">Your Profile</h1>
            <p className="text-sm text-paper/75 mt-1">Manage your account and contact information.</p>
          </div>
          <div className="flex items-center gap-3 rounded-2xl border border-paper/20 bg-paper/10 p-4">
            <div className="w-11 h-11 rounded-full bg-harvest text-forest flex items-center justify-center">
              <UserRound className="w-5 h-5" />
            </div>
            <div>
              <p className="font-semibold">{user.name}</p>
              <p className="text-xs text-paper/70 capitalize">{user.role}</p>
              {isFarmer && (
                <p className={`text-xs mt-1 ${user.is_approved ? "text-emerald-200" : "text-amber-200"}`}>
                  {user.is_approved ? "Approved farmer" : "Waiting for admin approval"}
                </p>
              )}
            </div>
          </div>
        </div>
      </section>

      {overviewLoading ? (
        <div className="h-28 bg-white border border-line rounded-2xl animate-pulse" />
      ) : isFarmer && overview ? (
        <section>
          <h2 className="font-display font-bold text-lg mb-3">Farm at a Glance</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <ProfileMetric label="ACTIVE CROPS" value={overview.activeListings} note={`${overview.totalListings} total listings`} Icon={Package} />
            <ProfileMetric label="TOTAL ORDERS" value={overview.totalOrders} note={`${overview.pendingOrders} pending`} Icon={ShoppingBag} />
            <ProfileMetric label="TOTAL ORDER VALUE" value={formatRupees(overview.totalRevenue)} note="Before discounts; excludes cancelled orders" Icon={CheckCircle2} />
            <ProfileMetric label="CUSTOMER RATING" value={`${Number(overview.averageRating).toFixed(1)} / 5`} note={`${overview.reviewCount} reviews`} Icon={Star} />
          </div>
        </section>
      ) : overview && user.role === "buyer" ? (
        <section>
          <h2 className="font-display font-bold text-lg mb-3">Shopping at a Glance</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <ProfileMetric label="TOTAL ORDERS" value={buyerOrders.length} note="Including past orders" Icon={ShoppingBag} />
            <ProfileMetric label="TOTAL SPENDING" value={formatRupees(buyerSpend)} note="Excludes cancelled orders" Icon={CheckCircle2} />
            <ProfileMetric label="SAVED CROPS" value={(overview.wishlist || []).length} note="Items in your wishlist" Icon={Star} />
          </div>
        </section>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        <aside className="bg-white border border-line rounded-2xl p-5 space-y-4">
          <div>
            <div className="flex justify-between text-sm font-semibold">
              <span>Profile completeness</span>
              <span className="font-mono text-forest">{profileCompletion}%</span>
            </div>
            <div className="h-2 rounded-full bg-paper overflow-hidden mt-2">
              <div className="h-full bg-leaf rounded-full" style={{ width: `${profileCompletion}%` }} />
            </div>
            <p className="text-xs text-ink/55 mt-2">Add your contact details so buyers or farmers can reach you.</p>
          </div>
          <div className="border-t border-line pt-4 space-y-3 text-sm">
            <div>
              <p className="text-xs text-ink/55">Email address</p>
              <p className="font-medium break-all">{user.email}</p>
            </div>
            <div>
              <p className="text-xs text-ink/55">Account role</p>
              <p className="font-medium capitalize">{user.role}</p>
            </div>
            <div>
              <p className="text-xs text-ink/55">Location</p>
              <p className="font-medium flex gap-1 items-start">
                <MapPin className="w-4 h-4 text-forest mt-0.5 shrink-0" />
                {city || "Add your city"}
              </p>
            </div>
          </div>
        </aside>

        <form onSubmit={handleSave} className="lg:col-span-2 bg-white border border-line rounded-2xl p-6 space-y-4">
          <div>
            <h2 className="font-display font-bold text-xl">Contact Details</h2>
            <p className="text-sm text-ink/60 mt-1">
              {isFarmer
                ? "These details help customers identify and contact your farm."
                : "Keep your contact and delivery details up to date."}
            </p>
          </div>

          <div>
            <label htmlFor="profile-name" className="block text-xs font-semibold mb-1">Full Name</label>
            <input
              id="profile-name"
              type="text"
              required
              maxLength="120"
              value={name}
              onChange={(event) => setName(event.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-line text-sm"
            />
          </div>

          <div>
            <label htmlFor="profile-email" className="block text-xs font-semibold mb-1">Email Address</label>
            <input
              id="profile-email"
              type="email"
              value={user.email}
              readOnly
              className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-paper/60 text-sm text-ink/60"
            />
            <p className="text-[11px] text-ink/50 mt-1">Email cannot be changed from this page.</p>
          </div>

          <div>
            <label htmlFor="profile-phone" className="block text-xs font-semibold mb-1">Phone Number</label>
            <input
              id="profile-phone"
              type="tel"
              maxLength="20"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              placeholder="Add a contact number"
              className="w-full px-3.5 py-2.5 rounded-xl border border-line text-sm"
            />
          </div>

          <div>
            <label htmlFor="profile-address" className="block text-xs font-semibold mb-1">
              {isFarmer ? "Farm / Village Address" : "Street / Delivery Address"}
            </label>
            <input
              id="profile-address"
              type="text"
              maxLength="255"
              value={address}
              onChange={(event) => setAddress(event.target.value)}
              placeholder={isFarmer ? "Farm or village address" : "Default delivery address"}
              className="w-full px-3.5 py-2.5 rounded-xl border border-line text-sm"
            />
          </div>

          <div>
            <label htmlFor="profile-city" className="block text-xs font-semibold mb-1">City / District</label>
            <input
              id="profile-city"
              type="text"
              maxLength="100"
              value={city}
              onChange={(event) => setCity(event.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-line text-sm"
            />
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-forest text-paper font-semibold text-sm hover:bg-leaf disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save Profile"}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}

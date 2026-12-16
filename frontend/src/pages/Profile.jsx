import { useState } from "react";
import { api } from "../api";
import { useAuth } from "../context/AuthContext";

export default function Profile({ showToast }) {
  const { user, loginUser } = useAuth();
  const [phone, setPhone] = useState(user?.phone || "");
  const [address, setAddress] = useState(user?.address || "");
  const [city, setCity] = useState(user?.city || "");
  const [saving, setSaving] = useState(false);

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const data = await api.updateProfile(user.user_id, { phone, address, city });
      loginUser(data.user);
      if (showToast) showToast("Profile updated successfully.");
    } catch (err) {
      if (showToast) showToast(err.message, "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="max-w-xl mx-auto px-4 py-8">
      <h1 className="text-3xl font-display font-bold text-ink mb-2">My Profile</h1>
      <p className="text-sm text-ink/70 mb-6">
        Manage your contact phone and default delivery address.
      </p>

      <form onSubmit={handleSave} className="bg-white border border-line rounded-2xl p-6 space-y-4">
        <div className="grid grid-cols-2 gap-4 text-sm pb-4 border-b border-line">
          <div>
            <p className="text-xs text-ink/60">Name</p>
            <p className="font-semibold">{user.name}</p>
          </div>
          <div>
            <p className="text-xs text-ink/60">Role</p>
            <p className="font-semibold capitalize">{user.role}</p>
          </div>
        </div>

        <div>
          <label htmlFor="prof-phone" className="block text-xs font-semibold mb-1">Phone Number</label>
          <input
            id="prof-phone"
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full px-3.5 py-2 rounded-xl border border-line text-sm"
          />
        </div>

        <div>
          <label htmlFor="prof-address" className="block text-xs font-semibold mb-1">Street / Village Address</label>
          <input
            id="prof-address"
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className="w-full px-3.5 py-2 rounded-xl border border-line text-sm"
          />
        </div>

        <div>
          <label htmlFor="prof-city" className="block text-xs font-semibold mb-1">City</label>
          <input
            id="prof-city"
            type="text"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="w-full px-3.5 py-2 rounded-xl border border-line text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2.5 rounded-xl bg-forest text-paper font-semibold text-sm hover:bg-leaf disabled:opacity-50"
        >
          {saving ? "Saving..." : "Save Profile"}
        </button>
      </form>
    </main>
  );
}

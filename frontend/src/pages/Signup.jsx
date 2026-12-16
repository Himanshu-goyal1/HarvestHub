import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Sprout, Tractor, ShoppingBag } from "lucide-react";
import { api } from "../api";
import { useAuth } from "../context/AuthContext";
import { validateEmail } from "../utils/formatters";

export default function Signup() {
  const { loginUser } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("Banur, Punjab");
  const [role, setRole] = useState("buyer");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    if (name.trim().length < 2) {
      setError("Name must be at least 2 characters.");
      return;
    }
    if (!validateEmail(email)) {
      setError("Please enter a valid email address.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    setLoading(true);
    try {
      const data = await api.signup({ name, email, password, role, phone, address, city });
      loginUser(data.user);
      navigate(data.user.role === "farmer" ? "/farmer" : "/buyer");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center px-4 py-12 bg-paper">
      <section className="w-full max-w-md bg-white border border-line rounded-3xl p-8 shadow-sm">
        <div className="flex items-center gap-2.5 text-forest mb-5">
          <span className="w-10 h-10 rounded-xl bg-forest text-paper flex items-center justify-center">
            <Sprout className="w-5 h-5" />
          </span>
          <div>
            <h1 className="text-2xl font-display font-bold leading-none">Harvest Hub</h1>
            <p className="text-xs text-soil mt-1">Create your marketplace account</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 mb-5">
          <button
            type="button"
            onClick={() => setRole("buyer")}
            className={`flex items-center justify-center gap-2 py-2.5 rounded-xl border text-sm font-semibold transition ${
              role === "buyer" ? "bg-forest text-paper border-forest" : "bg-paper/50 border-line"
            }`}
          >
            <ShoppingBag className="w-4 h-4" /> Buyer
          </button>
          <button
            type="button"
            onClick={() => setRole("farmer")}
            className={`flex items-center justify-center gap-2 py-2.5 rounded-xl border text-sm font-semibold transition ${
              role === "farmer" ? "bg-forest text-paper border-forest" : "bg-paper/50 border-line"
            }`}
          >
            <Tractor className="w-4 h-4" /> Farmer
          </button>
        </div>

        {error && (
          <div role="alert" className="mb-4 px-3.5 py-2.5 rounded-xl bg-red-50 border border-red-200 text-sm text-rust">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label htmlFor="signup-name" className="block text-xs font-semibold mb-1">Full Name</label>
            <input
              id="signup-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-line bg-paper/40 text-sm"
            />
          </div>

          <div>
            <label htmlFor="signup-email" className="block text-xs font-semibold mb-1">Email</label>
            <input
              id="signup-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-line bg-paper/40 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="signup-phone" className="block text-xs font-semibold mb-1">Phone</label>
              <input
                id="signup-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="9876543210"
                className="w-full px-3 py-2 rounded-xl border border-line bg-paper/40 text-sm"
              />
            </div>
            <div>
              <label htmlFor="signup-city" className="block text-xs font-semibold mb-1">City</label>
              <input
                id="signup-city"
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-line bg-paper/40 text-sm"
              />
            </div>
          </div>

          <div>
            <label htmlFor="signup-address" className="block text-xs font-semibold mb-1">Address</label>
            <input
              id="signup-address"
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="House / Street / Village"
              className="w-full px-3.5 py-2 rounded-xl border border-line bg-paper/40 text-sm"
            />
          </div>

          <div>
            <label htmlFor="signup-password" className="block text-xs font-semibold mb-1">Password</label>
            <input
              id="signup-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              className="w-full px-3.5 py-2 rounded-xl border border-line bg-paper/40 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-xl bg-forest text-paper font-semibold hover:bg-leaf disabled:opacity-50"
          >
            {loading ? "Creating Account..." : "Create Account"}
          </button>
        </form>

        <p className="text-sm text-center text-ink/70 mt-5">
          Already have an account?{" "}
          <Link to="/login" className="text-forest font-semibold hover:underline">Sign in</Link>
        </p>
      </section>
    </main>
  );
}

import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Sprout, Tractor, ShoppingBag, Shield } from "lucide-react";
import { api } from "../api";
import { useAuth } from "../context/AuthContext";
import { validateEmail } from "../utils/formatters";

export default function Login() {
  const { loginUser } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function goHome(role) {
    if (role === "admin") navigate("/admin");
    else if (role === "farmer") navigate("/farmer");
    else navigate("/buyer");
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    if (!validateEmail(email)) {
      setError("Please enter a valid email address.");
      return;
    }
    if (!password) {
      setError("Please enter your password.");
      return;
    }

    setLoading(true);
    try {
      const data = await api.login({ email, password });
      loginUser(data.user);
      goHome(data.user.role);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleDemoLogin(role) {
    setError("");
    setLoading(true);
    try {
      const data = await api.demoLogin(role);
      loginUser(data.user);
      goHome(data.user.role);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center px-4 py-12 bg-paper">
      <section className="w-full max-w-md bg-white border border-line rounded-3xl p-8 shadow-sm">
        <div className="flex items-center gap-2.5 text-forest mb-6">
          <span className="w-10 h-10 rounded-xl bg-forest text-paper flex items-center justify-center">
            <Sprout className="w-5 h-5" />
          </span>
          <div>
            <h1 className="text-2xl font-display font-bold leading-none">Harvest Hub</h1>
            <p className="text-xs text-soil mt-1">Direct Farm-to-Customer Mandi</p>
          </div>
        </div>

        <h2 className="text-xl font-display font-bold text-ink">Welcome back</h2>
        <p className="text-sm text-ink/70 mt-1 mb-6">
          Sign in to buy fresh produce, pre-order harvests, or manage your farm.
        </p>

        {error && (
          <div role="alert" className="mb-4 px-3.5 py-2.5 rounded-xl bg-red-50 border border-red-200 text-sm text-rust">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="login-email" className="block text-sm font-medium mb-1">
              Email Address
            </label>
            <input
              id="login-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-paper/40 text-sm"
            />
          </div>

          <div>
            <label htmlFor="login-password" className="block text-sm font-medium mb-1">
              Password
            </label>
            <input
              id="login-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-paper/40 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-xl bg-forest text-paper font-semibold hover:bg-leaf disabled:opacity-50 transition"
          >
            {loading ? "Signing in..." : "Sign In"}
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-line">
          <p className="text-xs font-medium text-ink/60 text-center mb-3">
            Quick Demo Access
          </p>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              disabled={loading}
              onClick={() => handleDemoLogin("buyer")}
              className="flex items-center justify-center gap-1 py-2 px-2 rounded-xl border border-line hover:border-forest text-xs font-semibold"
            >
              <ShoppingBag className="w-3.5 h-3.5 text-leaf" /> Buyer
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => handleDemoLogin("farmer")}
              className="flex items-center justify-center gap-1 py-2 px-2 rounded-xl border border-line hover:border-forest text-xs font-semibold"
            >
              <Tractor className="w-3.5 h-3.5 text-harvest" /> Farmer
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => handleDemoLogin("admin")}
              className="flex items-center justify-center gap-1 py-2 px-2 rounded-xl border border-line hover:border-forest text-xs font-semibold"
            >
              <Shield className="w-3.5 h-3.5 text-forest" /> Admin
            </button>
          </div>
        </div>

        <p className="text-sm text-center text-ink/70 mt-6">
          New to Harvest Hub?{" "}
          <Link to="/signup" className="text-forest font-semibold hover:underline">
            Create an account
          </Link>
        </p>
      </section>
    </main>
  );
}

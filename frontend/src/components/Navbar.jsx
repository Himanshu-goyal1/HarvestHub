import { useEffect, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { Sprout, ShoppingBasket, LogOut, Menu, X, Bell } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { api } from "../api";

export default function Navbar({ onOpenCart }) {
  const { user, logoutUser } = useAuth();
  const { totalCount } = useCart();
  const navigate = useNavigate();

  const [menuOpen, setMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);

  useEffect(() => {
    if (!user) return;
    api.getNotifications(user.user_id).then(setNotifications).catch(() => {});
  }, [user]);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  async function handleMarkRead() {
    if (!user) return;
    await api.markNotificationsRead(user.user_id).catch(() => {});
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
  }

  function handleLogout() {
    logoutUser();
    setMenuOpen(false);
    navigate("/login");
  }

  const homePath =
    user?.role === "admin" ? "/admin" : user?.role === "farmer" ? "/farmer" : "/buyer";

  const linkClass = ({ isActive }) =>
    `px-3 py-1.5 rounded-lg text-sm font-medium transition ${
      isActive ? "bg-forest text-paper" : "text-ink/80 hover:bg-line/50 hover:text-forest"
    }`;

  return (
    <header className="sticky top-0 z-30 bg-paper/95 backdrop-blur border-b border-line">
      <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
        <Link to={homePath} className="flex items-center gap-2.5 text-forest font-display font-bold text-xl">
          <span className="w-9 h-9 rounded-xl bg-forest text-paper flex items-center justify-center">
            <Sprout className="w-5 h-5" />
          </span>
          <span>Harvest Hub</span>
        </Link>

        {/* Desktop Nav */}
        {user && (
          <nav aria-label="Main navigation" className="hidden md:flex items-center gap-2">
            {user.role === "buyer" && (
              <>
                <NavLink to="/buyer" className={linkClass}>Marketplace</NavLink>
                <NavLink to="/orders" className={linkClass}>My Orders</NavLink>
              </>
            )}
            {user.role === "farmer" && (
              <NavLink to="/farmer" className={linkClass}>Farmer Studio</NavLink>
            )}
            {user.role === "admin" && (
              <NavLink to="/admin" className={linkClass}>Admin Console</NavLink>
            )}
            <NavLink to="/profile" className={linkClass}>Profile</NavLink>
          </nav>
        )}

        {/* Right Controls */}
        <div className="flex items-center gap-2.5">
          {/* Notifications Bell */}
          {user && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((p) => !p)}
                aria-label="Notifications"
                className="relative p-2 rounded-xl border border-line bg-white hover:border-forest"
              >
                <Bell className="w-4 h-4 text-forest" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rust text-white text-[10px] font-mono flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white border border-line rounded-2xl shadow-xl p-3 z-50">
                  <div className="flex items-center justify-between pb-2 border-b border-line">
                    <span className="text-xs font-bold uppercase text-ink/70">Notifications</span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={handleMarkRead}
                        className="text-xs text-forest font-semibold hover:underline"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-64 overflow-y-auto divide-y divide-line/60 mt-1">
                    {notifications.length === 0 ? (
                      <p className="text-xs text-ink/60 py-4 text-center">No notifications yet.</p>
                    ) : (
                      notifications.map((n) => (
                        <p
                          key={n.notification_id}
                          className={`py-2 text-xs ${n.is_read ? "text-ink/60" : "font-semibold text-ink"}`}
                        >
                          {n.message}
                        </p>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Cart Button */}
          {user && user.role === "buyer" && onOpenCart && (
            <button
              type="button"
              onClick={onOpenCart}
              aria-label="Open shopping cart"
              className="relative flex items-center gap-2 px-3 py-2 rounded-xl border border-line bg-white hover:border-forest text-sm font-medium"
            >
              <ShoppingBasket className="w-4 h-4 text-forest" />
              <span className="hidden sm:inline">Cart</span>
              {totalCount > 0 && (
                <span className="px-1.5 py-0.5 text-xs font-mono font-semibold rounded-full bg-harvest text-ink">
                  {totalCount}
                </span>
              )}
            </button>
          )}

          {user && (
            <div className="hidden md:flex items-center gap-3 pl-2 border-l border-line">
              <div className="text-right">
                <p className="text-sm font-semibold leading-tight">{user.name}</p>
                <p className="text-xs text-soil capitalize">{user.role}</p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="p-2 rounded-lg text-ink/70 hover:text-rust hover:bg-red-50"
                aria-label="Log out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          )}

          {user && (
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              className="md:hidden p-2 rounded-lg border border-line"
              aria-label="Toggle navigation menu"
            >
              {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          )}
        </div>
      </div>

      {/* Mobile Menu */}
      {user && menuOpen && (
        <div className="md:hidden border-t border-line bg-paper px-4 py-3 space-y-2">
          <div className="pb-2 border-b border-line flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold">{user.name}</p>
              <p className="text-xs text-soil capitalize">{user.role} • {user.city}</p>
            </div>
            <button type="button" onClick={handleLogout} className="text-sm font-medium text-rust flex items-center gap-1">
              <LogOut className="w-4 h-4" /> Log out
            </button>
          </div>
          <nav className="flex flex-col gap-1">
            {user.role === "buyer" && (
              <>
                <NavLink to="/buyer" onClick={() => setMenuOpen(false)} className={linkClass}>Marketplace</NavLink>
                <NavLink to="/orders" onClick={() => setMenuOpen(false)} className={linkClass}>My Orders</NavLink>
              </>
            )}
            {user.role === "farmer" && (
              <NavLink to="/farmer" onClick={() => setMenuOpen(false)} className={linkClass}>Farmer Studio</NavLink>
            )}
            {user.role === "admin" && (
              <NavLink to="/admin" onClick={() => setMenuOpen(false)} className={linkClass}>Admin Console</NavLink>
            )}
            <NavLink to="/profile" onClick={() => setMenuOpen(false)} className={linkClass}>Profile</NavLink>
          </nav>
        </div>
      )}
    </header>
  );
}

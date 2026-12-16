import { lazy, Suspense, useCallback, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { CartProvider } from "./context/CartContext";
import Navbar from "./components/Navbar";
import CartDrawer from "./components/CartDrawer";
import ProtectedRoute from "./components/ProtectedRoute";
import Toast from "./components/Toast";
// Load route pages only when a user visits them to keep the first bundle smaller.
const Login = lazy(() => import("./pages/Login"));
const Signup = lazy(() => import("./pages/Signup"));
const BuyerDashboard = lazy(() => import("./pages/BuyerDashboard"));
const ProductDetail = lazy(() => import("./pages/ProductDetail"));
const BuyerOrders = lazy(() => import("./pages/BuyerOrders"));
const FarmerDashboard = lazy(() => import("./pages/FarmerDashboard"));
const AdminDashboard = lazy(() => import("./pages/AdminDashboard"));
const Profile = lazy(() => import("./pages/Profile"));
const NotFound = lazy(() => import("./pages/NotFound"));

function HomeRedirect() {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === "admin") return <Navigate to="/admin" replace />;
  return <Navigate to={user.role === "farmer" ? "/farmer" : "/buyer"} replace />;
}

function AppShell() {
  const { user } = useAuth();
  const [cartOpen, setCartOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, type = "success") => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((current) => (current?.message === message ? null : current));
    }, 3500);
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-paper text-ink">
      {user && <Navbar onOpenCart={() => setCartOpen(true)} />}

      <div className="flex-1">
        <Suspense
          fallback={
            <div className="max-w-6xl mx-auto px-4 py-16 text-center text-sm text-ink/60">
              Loading page...
            </div>
          }
        >
          <Routes>
          <Route path="/" element={<HomeRedirect />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />

          <Route
            path="/buyer"
            element={
              <ProtectedRoute allowedRole="buyer">
                <BuyerDashboard refreshKey={refreshKey} showToast={showToast} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/product/:id"
            element={
              <ProtectedRoute allowedRole="buyer">
                <ProductDetail showToast={showToast} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/orders"
            element={
              <ProtectedRoute allowedRole="buyer">
                <BuyerOrders showToast={showToast} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/farmer"
            element={
              <ProtectedRoute allowedRole="farmer">
                <FarmerDashboard showToast={showToast} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRole="admin">
                <AdminDashboard showToast={showToast} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <Profile showToast={showToast} />
              </ProtectedRoute>
            }
          />

            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </div>

      {user && user.role === "buyer" && (
        <CartDrawer
          isOpen={cartOpen}
          onClose={() => setCartOpen(false)}
          onOrderSuccess={() => setRefreshKey((k) => k + 1)}
          showToast={showToast}
        />
      )}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <CartProvider>
          <AppShell />
        </CartProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

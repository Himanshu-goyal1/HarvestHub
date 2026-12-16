import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Search, SlidersHorizontal, RefreshCw } from "lucide-react";
import { api } from "../api";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import ProduceCard from "../components/ProduceCard";

const ITEMS_PER_PAGE = 6;
const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export default function BuyerDashboard({ refreshKey, showToast }) {
  const { user } = useAuth();
  const { addToCart } = useCart();
  const searchInputRef = useRef(null);

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [wishlistIds, setWishlistIds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Separate "Order Now", "Pre-Order", and "Wishlist" menus + filters
  const [menuTab, setMenuTab] = useState("order_now");
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [selectedFarmer, setSelectedFarmer] = useState("All");
  const [selectedMonth, setSelectedMonth] = useState("");
  const [hideOutOfStock, setHideOutOfStock] = useState(false);
  const [maxPrice, setMaxPrice] = useState(500);
  const [sortBy, setSortBy] = useState("newest");
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim().toLowerCase());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    function handleKeyPress(e) {
      if (e.key === "/" && document.activeElement.tagName !== "INPUT") {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    }
    window.addEventListener("keydown", handleKeyPress);
    return () => window.removeEventListener("keydown", handleKeyPress);
  }, []);

  const loadMarketplace = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [prodData, catData, wishData] = await Promise.all([
        api.getProducts(),
        api.getCategories(),
        api.getWishlist(user.user_id),
      ]);
      setProducts(prodData);
      setCategories(catData);
      setWishlistIds(wishData);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [user.user_id]);

  useEffect(() => {
    loadMarketplace();
  }, [loadMarketplace, refreshKey]);

  const farmerNames = useMemo(() => {
    return Array.from(new Set(products.map((p) => p.farmer_name))).sort();
  }, [products]);

  const filteredProducts = useMemo(() => {
    const now = new Date();

    const list = products.filter((item) => {
      const isPreorder = item.available_from && new Date(item.available_from) > now;
      if (menuTab === "order_now" && isPreorder) return false;
      if (menuTab === "preorder" && !isPreorder) return false;
      if (menuTab === "wishlist" && !wishlistIds.includes(item.product_id)) return false;

      if (hideOutOfStock && !isPreorder && Number(item.quantity) <= 0) return false;
      if (selectedCategory !== "All" && item.category_name !== selectedCategory) return false;
      if (selectedFarmer !== "All" && item.farmer_name !== selectedFarmer) return false;
      if (Number(item.price) > maxPrice) return false;

      if (selectedMonth) {
        const dateStr = item.harvest_date || item.available_from;
        if (!dateStr || new Date(dateStr).getMonth() + 1 !== Number(selectedMonth)) {
          return false;
        }
      }

      if (debouncedSearch) {
        const match =
          item.product_name.toLowerCase().includes(debouncedSearch) ||
          item.farmer_name.toLowerCase().includes(debouncedSearch) ||
          (item.description || "").toLowerCase().includes(debouncedSearch);
        if (!match) return false;
      }

      return true;
    });

    const sorted = [...list];
    if (sortBy === "price_asc") sorted.sort((a, b) => Number(a.price) - Number(b.price));
    else if (sortBy === "price_desc") sorted.sort((a, b) => Number(b.price) - Number(a.price));
    else if (sortBy === "rating_desc") sorted.sort((a, b) => Number(b.avg_rating) - Number(a.avg_rating));
    else sorted.sort((a, b) => b.product_id - a.product_id);

    return sorted;
  }, [
    products,
    wishlistIds,
    menuTab,
    hideOutOfStock,
    selectedCategory,
    selectedFarmer,
    maxPrice,
    selectedMonth,
    debouncedSearch,
    sortBy,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / ITEMS_PER_PAGE));
  const paginatedProducts = useMemo(() => {
    const start = (page - 1) * ITEMS_PER_PAGE;
    return filteredProducts.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredProducts, page]);

  async function handleAddToCart(product, isPreorder) {
    try {
      await addToCart(product, 1, isPreorder);
      if (showToast) {
        showToast(
          `${isPreorder ? "Pre-ordered" : "Added"} 1 ${product.unit} of ${product.product_name} to basket.`
        );
      }
    } catch (err) {
      if (showToast) showToast(err.message, "error");
    }
  }

  async function handleToggleWishlist(productId) {
    try {
      const res = await api.toggleWishlist(user.user_id, productId);
      setWishlistIds((prev) =>
        res.saved ? [...prev, productId] : prev.filter((id) => id !== productId)
      );
    } catch (err) {
      if (showToast) showToast(err.message, "error");
    }
  }

  return (
    <main className="max-w-6xl mx-auto px-4 py-8">
      {/* Hero Banner */}
      <section className="bg-forest text-paper rounded-3xl p-6 sm:p-8 mb-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <span className="inline-block text-xs font-mono uppercase tracking-wider px-3 py-1 rounded-full bg-leaf/40 text-harvest mb-3">
            Direct from Punjab Farms
          </span>
          <h1 className="text-3xl sm:text-4xl font-display font-bold">Fresh Harvest Marketplace</h1>
          <p className="text-paper/80 text-sm sm:text-base mt-2 max-w-xl">
            Order in-stock crops today or reserve upcoming seasonal harvests directly from local farmers.
          </p>
        </div>

        {/* Separate Order Now vs Pre-Order vs Wishlist Menu */}
        <div className="flex flex-wrap gap-2 bg-paper/10 p-1.5 rounded-2xl border border-paper/20">
          {[
            { id: "order_now", label: "Order Now" },
            { id: "preorder", label: "Pre-Orders" },
            { id: "wishlist", label: `Wishlist (${wishlistIds.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setMenuTab(tab.id);
                setPage(1);
              }}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition ${
                menuTab === tab.id ? "bg-harvest text-ink" : "text-paper hover:bg-paper/10"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </section>

      {/* Filters */}
      <section aria-label="Marketplace filters" className="bg-white border border-line rounded-2xl p-4 sm:p-5 mb-6 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-center">
          <div className="relative md:col-span-2">
            <Search className="w-4 h-4 text-ink/50 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              ref={searchInputRef}
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder='Search crops or farmers (press "/" to focus)...'
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-line bg-paper/40 text-sm"
            />
          </div>

          <select
            aria-label="Filter by farmer"
            value={selectedFarmer}
            onChange={(e) => {
              setSelectedFarmer(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2.5 rounded-xl border border-line bg-paper/40 text-sm"
          >
            <option value="All">All Farmers</option>
            {farmerNames.map((name) => (
              <option key={name} value={name}>{name}</option>
            ))}
          </select>

          <select
            aria-label="Filter by harvest month"
            value={selectedMonth}
            onChange={(e) => {
              setSelectedMonth(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2.5 rounded-xl border border-line bg-paper/40 text-sm"
          >
            <option value="">All Harvest Months</option>
            {MONTHS.map((m, idx) => (
              <option key={m} value={idx + 1}>{m}</option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-line/70">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setSelectedCategory("All");
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold ${
                selectedCategory === "All" ? "bg-forest text-paper" : "bg-paper border border-line"
              }`}
            >
              All
            </button>
            {categories.map((cat) => (
              <button
                key={cat.category_id}
                type="button"
                onClick={() => {
                  setSelectedCategory(cat.category_name);
                  setPage(1);
                }}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold ${
                  selectedCategory === cat.category_name
                    ? "bg-forest text-paper"
                    : "bg-paper border border-line"
                }`}
              >
                {cat.category_name}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-1.5 text-xs font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={hideOutOfStock}
                onChange={(e) => setHideOutOfStock(e.target.checked)}
              />
              Hide out-of-stock
            </label>

            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold">Max: ₹{maxPrice}</span>
              <input
                type="range"
                min="20"
                max="500"
                step="10"
                value={maxPrice}
                onChange={(e) => setMaxPrice(Number(e.target.value))}
                className="w-24"
              />
            </div>

            <div className="flex items-center gap-1.5">
              <SlidersHorizontal className="w-3.5 h-3.5 text-soil" />
              <select
                aria-label="Sort products"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="px-2.5 py-1.5 rounded-xl border border-line bg-paper/40 text-xs font-medium"
              >
                <option value="newest">Newest</option>
                <option value="rating_desc">Top Rated</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
              </select>
            </div>
          </div>
        </div>
      </section>

      {/* Product Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="h-64 bg-white border border-line rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : error ? (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-8 text-center space-y-3">
          <p className="text-rust font-medium">{error}</p>
          <button
            type="button"
            onClick={loadMarketplace}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-forest text-paper text-sm font-semibold"
          >
            <RefreshCw className="w-4 h-4" /> Retry
          </button>
        </div>
      ) : paginatedProducts.length === 0 ? (
        <div className="bg-white border border-line rounded-2xl p-12 text-center">
          <h2 className="text-lg font-display font-bold">No matching crops found</h2>
          <p className="text-sm text-ink/70 mt-1">Try adjusting your filters or switching tabs.</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {paginatedProducts.map((product) => (
              <ProduceCard
                key={product.product_id}
                product={product}
                isWishlisted={wishlistIds.includes(product.product_id)}
                onToggleWishlist={handleToggleWishlist}
                onAddToCart={handleAddToCart}
              />
            ))}
          </div>

          {totalPages > 1 && (
            <div className="mt-8 flex items-center justify-center gap-3">
              <button
                type="button"
                disabled={page === 1}
                onClick={() => setPage((p) => p - 1)}
                className="px-4 py-2 rounded-xl border border-line bg-white text-sm font-medium disabled:opacity-40"
              >
                Previous
              </button>
              <span className="text-sm font-mono">Page {page} of {totalPages}</span>
              <button
                type="button"
                disabled={page === totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="px-4 py-2 rounded-xl border border-line bg-white text-sm font-medium disabled:opacity-40"
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </main>
  );
}

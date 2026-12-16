import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Search, SlidersHorizontal, RefreshCw } from "lucide-react";
import { api } from "../api";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import ProduceCard from "../components/ProduceCard";
import useDebounce from "../hooks/useDebounce";
import useInfiniteScroll from "../hooks/useInfiniteScroll";

const ITEMS_PER_PAGE = 6;
const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export default function BuyerDashboard({ refreshKey, showToast }) {
  const { user } = useAuth();
  const { addToCart } = useCart();
  const searchInputRef = useRef(null);
  const requestVersionRef = useRef(0);
  const loadingMoreRef = useRef(false);
  const firstPageLoadingRef = useRef(true);

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [farmers, setFarmers] = useState([]);
  const [wishlistIds, setWishlistIds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState("");
  const [moreError, setMoreError] = useState("");
  const [retryKey, setRetryKey] = useState(0);

  const [menuTab, setMenuTab] = useState("order_now");
  const [searchInput, setSearchInput] = useState("");
  const debouncedSearch = useDebounce(searchInput.trim(), 350);
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [selectedFarmer, setSelectedFarmer] = useState("All");
  const [selectedMonth, setSelectedMonth] = useState("");
  const [hideOutOfStock, setHideOutOfStock] = useState(false);
  const [maxPrice, setMaxPrice] = useState(500);
  const [sortBy, setSortBy] = useState("newest");

  // Keep the filter values together so the first page and later pages use the same filters.
  const filters = useMemo(() => ({
    search: debouncedSearch,
    category: selectedCategory,
    farmerName: selectedFarmer,
    month: selectedMonth,
    hideOutOfStock,
    maxPrice,
    sort: sortBy,
    mode: menuTab === "wishlist" ? undefined : menuTab,
    wishlistUserId: menuTab === "wishlist" ? user.user_id : undefined,
  }), [
    debouncedSearch,
    selectedCategory,
    selectedFarmer,
    selectedMonth,
    hideOutOfStock,
    maxPrice,
    sortBy,
    menuTab,
    user.user_id,
  ]);

  // Load dropdowns and the buyer's wishlist once.
  useEffect(() => {
    let active = true;

    Promise.all([
      api.getCategories(),
      api.getFarmers(),
      api.getWishlist(user.user_id),
    ])
      .then(([categoryData, farmerData, wishlistData]) => {
        if (!active) return;
        setCategories(categoryData);
        setFarmers(farmerData);
        setWishlistIds(wishlistData);
      })
      .catch((err) => {
        if (active && showToast) showToast(err.message, "error");
      });

    return () => {
      active = false;
    };
  }, [user.user_id, showToast]);

  // Load the first six products whenever a filter changes.
  useEffect(() => {
    const version = ++requestVersionRef.current;
    let active = true;
    loadingMoreRef.current = false;
    firstPageLoadingRef.current = true;
    setLoadingMore(false);
    setProducts([]);
    setHasMore(false);
    setMoreError("");
    setLoading(true);
    setError("");

    api.getProducts({ ...filters, limit: ITEMS_PER_PAGE, offset: 0 })
      .then((result) => {
        if (!active || version !== requestVersionRef.current) return;
        setProducts(result.items);
        setHasMore(result.hasMore);
      })
      .catch((err) => {
        if (active && version === requestVersionRef.current) setError(err.message);
      })
      .finally(() => {
        if (active && version === requestVersionRef.current) {
          firstPageLoadingRef.current = false;
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [filters, refreshKey, retryKey]);

  // Fetch the next batch only when the bottom of the product list is reached.
  const loadMore = useCallback(async () => {
    if (firstPageLoadingRef.current || loadingMoreRef.current || loading || loadingMore || !hasMore) return;

    const version = requestVersionRef.current;
    loadingMoreRef.current = true;
    setLoadingMore(true);
    setMoreError("");

    try {
      const result = await api.getProducts({
        ...filters,
        limit: ITEMS_PER_PAGE,
        offset: products.length,
      });

      if (version !== requestVersionRef.current) return;

      setProducts((current) => {
        const existingIds = new Set(current.map((item) => item.product_id));
        const newItems = result.items.filter((item) => !existingIds.has(item.product_id));
        return [...current, ...newItems];
      });
      setHasMore(result.hasMore);
    } catch (err) {
      if (version === requestVersionRef.current) setMoreError(err.message);
    } finally {
      if (version === requestVersionRef.current) {
        loadingMoreRef.current = false;
        setLoadingMore(false);
      }
    }
  }, [filters, products.length, loading, loadingMore, hasMore]);

  const bottomRef = useInfiniteScroll({
    onLoadMore: loadMore,
    hasMore: hasMore && !moreError,
    isLoading: loading || loadingMore,
  });

  // Pressing / gives keyboard users a quick way to focus marketplace search.
  useEffect(() => {
    function handleKeyPress(event) {
      if (event.key === "/" && document.activeElement?.tagName !== "INPUT") {
        event.preventDefault();
        searchInputRef.current?.focus();
      }
    }

    window.addEventListener("keydown", handleKeyPress);
    return () => window.removeEventListener("keydown", handleKeyPress);
  }, []);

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
      const result = await api.toggleWishlist(user.user_id, productId);
      setWishlistIds((current) => (
        result.saved
          ? [...current, productId]
          : current.filter((id) => id !== productId)
      ));

      // Remove an item immediately when it is unsaved from the Wishlist tab.
      if (!result.saved && menuTab === "wishlist") {
        setProducts((current) => current.filter((item) => item.product_id !== productId));
      }
    } catch (err) {
      if (showToast) showToast(err.message, "error");
    }
  }

  return (
    <main className="max-w-6xl mx-auto px-4 py-8">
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

        <div className="flex flex-wrap gap-2 bg-paper/10 p-1.5 rounded-2xl border border-paper/20">
          {[
            { id: "order_now", label: "Order Now" },
            { id: "preorder", label: "Pre-Orders" },
            { id: "wishlist", label: `Wishlist (${wishlistIds.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMenuTab(tab.id)}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition ${
                menuTab === tab.id ? "bg-harvest text-ink" : "text-paper hover:bg-paper/10"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </section>

      <section aria-label="Marketplace filters" className="bg-white border border-line rounded-2xl p-4 sm:p-5 mb-6 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-center">
          <div className="relative md:col-span-2">
            <Search className="w-4 h-4 text-ink/50 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              ref={searchInputRef}
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder='Search crops or farmers (press "/" to focus)...'
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-line bg-paper/40 text-sm"
            />
          </div>

          <select
            aria-label="Filter by farmer"
            value={selectedFarmer}
            onChange={(event) => setSelectedFarmer(event.target.value)}
            className="px-3 py-2.5 rounded-xl border border-line bg-paper/40 text-sm"
          >
            <option value="All">All Farmers</option>
            {farmers.map((farmer) => (
              <option key={farmer.user_id} value={farmer.name}>{farmer.name}</option>
            ))}
          </select>

          <select
            aria-label="Filter by harvest month"
            value={selectedMonth}
            onChange={(event) => setSelectedMonth(event.target.value)}
            className="px-3 py-2.5 rounded-xl border border-line bg-paper/40 text-sm"
          >
            <option value="">All Harvest Months</option>
            {MONTHS.map((month, index) => (
              <option key={month} value={index + 1}>{month}</option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-line/70">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedCategory("All")}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold ${
                selectedCategory === "All" ? "bg-forest text-paper" : "bg-paper border border-line"
              }`}
            >
              All
            </button>
            {categories.map((category) => (
              <button
                key={category.category_id}
                type="button"
                onClick={() => setSelectedCategory(category.category_name)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold ${
                  selectedCategory === category.category_name
                    ? "bg-forest text-paper"
                    : "bg-paper border border-line"
                }`}
              >
                {category.category_name}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-1.5 text-xs font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={hideOutOfStock}
                onChange={(event) => setHideOutOfStock(event.target.checked)}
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
                onChange={(event) => setMaxPrice(Number(event.target.value))}
                className="w-24"
              />
            </div>

            <div className="flex items-center gap-1.5">
              <SlidersHorizontal className="w-3.5 h-3.5 text-soil" />
              <select
                aria-label="Sort products"
                value={sortBy}
                onChange={(event) => setSortBy(event.target.value)}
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

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3, 4, 5, 6].map((item) => (
            <div key={item} className="h-64 bg-white border border-line rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : error ? (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-8 text-center space-y-3">
          <p className="text-rust font-medium">{error}</p>
          <button
            type="button"
            onClick={() => setRetryKey((current) => current + 1)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-forest text-paper text-sm font-semibold"
          >
            <RefreshCw className="w-4 h-4" /> Retry
          </button>
        </div>
      ) : products.length === 0 ? (
        <div className="bg-white border border-line rounded-2xl p-12 text-center">
          <h2 className="text-lg font-display font-bold">No matching crops found</h2>
          <p className="text-sm text-ink/70 mt-1">Try adjusting your filters or switching tabs.</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {products.map((product) => (
              <ProduceCard
                key={product.product_id}
                product={product}
                isWishlisted={wishlistIds.includes(product.product_id)}
                onToggleWishlist={handleToggleWishlist}
                onAddToCart={handleAddToCart}
              />
            ))}
          </div>

          {moreError && (
            <div className="mt-5 text-center">
              <p className="text-sm text-rust mb-2">{moreError}</p>
              <button
                type="button"
                onClick={loadMore}
                className="px-4 py-2 rounded-xl border border-line bg-white text-sm font-semibold"
              >
                Retry loading more
              </button>
            </div>
          )}

          {loadingMore && <p className="text-center text-sm text-ink/60 mt-6">Loading more crops...</p>}
          {hasMore && !moreError && (
            <div ref={bottomRef} className="mt-6 flex justify-center">
              <button
                type="button"
                onClick={loadMore}
                disabled={loadingMore}
                className="px-5 py-2.5 rounded-xl border border-line bg-white text-sm font-semibold disabled:opacity-50"
              >
                {loadingMore ? "Loading..." : "Load more crops"}
              </button>
            </div>
          )}
          {!hasMore && <p className="text-center text-xs text-ink/50 mt-8">You have reached the end of the marketplace.</p>}
        </>
      )}
    </main>
  );
}

import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Calendar, Leaf, MapPin, ShoppingBasket, Star, User } from "lucide-react";
import { api } from "../api";
import { useCart } from "../context/CartContext";
import { formatDate, formatRupees, getStockBadge } from "../utils/formatters";

export default function ProductDetail({ showToast }) {
  const { id } = useParams();
  const { addToCart } = useCart();

  const [product, setProduct] = useState(null);
  const [qty, setQty] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;
    async function load() {
      setLoading(true);
      try {
        const data = await api.getProductById(id);
        if (mounted) setProduct(data);
      } catch (err) {
        if (mounted) setError(err.message);
      } finally {
        if (mounted) setLoading(false);
      }
    }
    load();
    return () => {
      mounted = false;
    };
  }, [id]);

  if (loading) {
    return (
      <main className="max-w-4xl mx-auto px-4 py-12">
        <div className="h-64 bg-white border border-line rounded-2xl animate-pulse" />
      </main>
    );
  }

  if (error || !product) {
    return (
      <main className="max-w-4xl mx-auto px-4 py-12 text-center space-y-4">
        <p className="text-rust">{error || "Product not found."}</p>
        <Link to="/buyer" className="text-forest font-semibold hover:underline">
          Back to Marketplace
        </Link>
      </main>
    );
  }

  const stock = getStockBadge(product.quantity);
  const isPreorder = product.available_from && new Date(product.available_from) > new Date();

  async function handleAdd() {
    try {
      await addToCart(product, qty, Boolean(isPreorder));
      if (showToast) showToast(`Added ${qty} ${product.unit} of ${product.product_name} to basket.`);
    } catch (err) {
      if (showToast) showToast(err.message, "error");
    }
  }

  return (
    <main className="max-w-4xl mx-auto px-4 py-8 space-y-6">
      <Link to="/buyer" className="inline-flex items-center gap-1.5 text-sm font-medium text-forest hover:underline">
        <ArrowLeft className="w-4 h-4" /> Back to Marketplace
      </Link>

      <article className="bg-white border border-line rounded-3xl p-6 sm:p-8 shadow-sm">
        <div className="flex flex-wrap items-center gap-2 mb-4">
          <span className="stamp-badge text-xs font-mono font-semibold px-3 py-1 rounded-full">
            {product.category_name}
          </span>
          {Boolean(product.is_organic) && (
            <span className="inline-flex items-center gap-1 text-xs font-medium px-3 py-1 rounded-full bg-emerald-50 text-forest border border-emerald-200">
              <Leaf className="w-3.5 h-3.5" /> Organic
            </span>
          )}
          <span className={`text-xs font-medium px-3 py-1 rounded-full border ${stock.color}`}>
            {isPreorder ? `Pre-Order • Available ${formatDate(product.available_from)}` : `${stock.label} (${product.quantity} ${product.unit})`}
          </span>
        </div>

        <h1 className="text-3xl font-display font-bold text-ink">{product.product_name}</h1>
        <p className="text-ink/80 mt-3 leading-relaxed">{product.description}</p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 my-6 p-4 rounded-2xl bg-paper border border-line">
          <div className="flex items-center gap-2.5">
            <User className="w-4 h-4 text-forest" />
            <div>
              <p className="text-xs text-ink/60">Farmer</p>
              <p className="text-sm font-semibold">
                {product.farmer_name}{" "}
                {Number(product.farmer_rating) > 0 && (
                  <span className="text-amber-700 font-mono text-xs">
                    (★ {product.farmer_rating})
                  </span>
                )}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <MapPin className="w-4 h-4 text-soil" />
            <div>
              <p className="text-xs text-ink/60">Location</p>
              <p className="text-sm font-semibold">{product.farmer_location}</p>
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <Calendar className="w-4 h-4 text-leaf" />
            <div>
              <p className="text-xs text-ink/60">Harvest Date</p>
              <p className="text-sm font-semibold">{formatDate(product.harvest_date)}</p>
            </div>
          </div>
        </div>

        <div className="pt-5 border-t border-line flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="text-3xl font-mono font-bold text-forest">{formatRupees(product.price)}</span>
            <span className="text-sm text-ink/60"> / {product.unit}</span>
          </div>

          <div className="flex items-center gap-3">
            <input
              type="number"
              min="1"
              max={isPreorder ? 100 : Math.max(1, product.quantity)}
              value={qty}
              onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))}
              className="w-20 px-3 py-2 rounded-xl border border-line font-mono text-sm text-center"
            />
            <button
              type="button"
              disabled={!isPreorder && product.quantity <= 0}
              onClick={handleAdd}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-forest text-paper font-semibold hover:bg-leaf disabled:opacity-40"
            >
              <ShoppingBasket className="w-4 h-4" />
              {isPreorder ? "Pre-Order" : "Add to Basket"}
            </button>
          </div>
        </div>
      </article>

      {/* Customer Reviews Section */}
      <section className="bg-white border border-line rounded-3xl p-6">
        <h2 className="text-xl font-display font-bold mb-4">
          Verified Buyer Reviews ({product.reviews?.length || 0})
        </h2>
        {!product.reviews || product.reviews.length === 0 ? (
          <p className="text-sm text-ink/60">No reviews yet. Reviews can be posted after delivery.</p>
        ) : (
          <div className="space-y-3">
            {product.reviews.map((rev) => (
              <div key={rev.review_id} className="p-4 rounded-xl bg-paper border border-line">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-sm">{rev.buyer_name}</span>
                  <span className="inline-flex items-center gap-1 text-xs font-mono text-amber-700">
                    <Star className="w-3.5 h-3.5 fill-harvest text-harvest" /> {rev.rating}/5
                  </span>
                </div>
                <p className="text-sm text-ink/80 mt-1">{rev.comment}</p>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}

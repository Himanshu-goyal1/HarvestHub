import { Link } from "react-router-dom";
import { CalendarClock, Heart, Leaf, MapPin, Plus, Star, User } from "lucide-react";
import { formatDate, formatRupees, getStockBadge } from "../utils/formatters";

export default function ProduceCard({
  product,
  isWishlisted,
  onToggleWishlist,
  onAddToCart,
}) {
  const stock = getStockBadge(product.quantity);
  const isPreorder =
    product.available_from && new Date(product.available_from) > new Date();
  const isDisabled = !isPreorder && Number(product.quantity) <= 0;

  return (
    <article className="bg-white border border-line rounded-2xl p-5 flex flex-col justify-between card-hover">
      <div>
        {/* Category, Organic, Wishlist Row */}
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="stamp-badge text-xs font-mono font-medium px-2.5 py-0.5 rounded-full">
              {product.category_name}
            </span>
            {Boolean(product.is_organic) && (
              <span className="inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full bg-emerald-50 text-forest border border-emerald-200">
                <Leaf className="w-3 h-3" /> Organic
              </span>
            )}
          </div>

          {onToggleWishlist && (
            <button
              type="button"
              onClick={() => onToggleWishlist(product.product_id)}
              aria-label={isWishlisted ? "Remove from wishlist" : "Save to wishlist"}
              className="p-1.5 rounded-full hover:bg-paper transition"
            >
              <Heart
                className={`w-4 h-4 ${
                  isWishlisted ? "fill-rust text-rust" : "text-ink/40"
                }`}
              />
            </button>
          )}
        </div>

        {/* Title */}
        <Link to={`/product/${product.product_id}`} className="block group">
          <h3 className="text-lg font-display font-bold text-ink group-hover:text-forest transition">
            {product.product_name}
          </h3>
        </Link>

        <div className="flex items-center gap-2 mt-1 text-xs">
          <span className="font-medium text-soil">{product.grade || "Grade A"}</span>
          {Number(product.avg_rating) > 0 && (
            <span className="inline-flex items-center gap-1 font-mono text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
              <Star className="w-3 h-3 fill-harvest text-harvest" />
              {product.avg_rating} ({product.review_count})
            </span>
          )}
        </div>

        <p className="text-sm text-ink/75 mt-2 line-clamp-2">
          {product.description || "Freshly harvested produce directly from the farm."}
        </p>

        {isPreorder ? (
          <p className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200">
            <CalendarClock className="w-3.5 h-3.5" />
            Pre-Order • Available {formatDate(product.available_from)}
          </p>
        ) : (
          <span className={`mt-2.5 inline-block text-xs font-medium px-2.5 py-0.5 rounded-full border ${stock.color}`}>
            {stock.label}
          </span>
        )}
      </div>

      {/* Farmer & Price Footer */}
      <div className="mt-4 pt-4 border-t border-line/80 space-y-3">
        <div className="flex items-center justify-between text-xs text-ink/70">
          <span className="flex items-center gap-1">
            <User className="w-3.5 h-3.5 text-leaf" />
            {product.farmer_name}
          </span>
          <span className="flex items-center gap-1">
            <MapPin className="w-3.5 h-3.5 text-soil" />
            {product.farmer_location || "Punjab"}
          </span>
        </div>

        <div className="flex items-center justify-between gap-3">
          <div>
            <span className="text-xl font-mono font-bold text-forest">
              {formatRupees(product.price)}
            </span>
            <span className="text-xs text-ink/60"> / {product.unit}</span>
            {!isPreorder && (
              <p className="text-xs text-ink/60">
                {product.quantity} {product.unit} available
              </p>
            )}
          </div>

          <button
            type="button"
            disabled={isDisabled}
            onClick={() => onAddToCart(product, isPreorder)}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-medium disabled:opacity-40 transition ${
              isPreorder
                ? "bg-harvest text-ink hover:bg-amber-400"
                : "bg-forest text-paper hover:bg-leaf"
            }`}
          >
            <Plus className="w-4 h-4" />
            {isPreorder ? "Pre-Order" : "Add"}
          </button>
        </div>
      </div>
    </article>
  );
}

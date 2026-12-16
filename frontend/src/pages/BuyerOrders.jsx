import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Package, RefreshCw, Star } from "lucide-react";
import { api } from "../api";
import { useAuth } from "../context/AuthContext";
import Modal from "../components/Modal";
import { formatDate, formatRupees } from "../utils/formatters";

const STATUS_STYLES = {
  PLACED: "bg-amber-100 text-amber-800 border-amber-200",
  PREORDERED: "bg-purple-100 text-purple-800 border-purple-200",
  CONFIRMED: "bg-sky-100 text-sky-800 border-sky-200",
  SHIPPED: "bg-indigo-100 text-indigo-800 border-indigo-200",
  DELIVERED: "bg-emerald-100 text-forest border-emerald-200",
  CANCELLED: "bg-red-100 text-rust border-red-200",
};

export default function BuyerOrders({ showToast }) {
  const { user } = useAuth();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  // Review Modal State
  const [reviewItem, setReviewItem] = useState(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.getOrders({ buyerId: user.user_id });
      setOrders(data);
    } catch (err) {
      if (showToast) showToast(err.message, "error");
    } finally {
      setLoading(false);
    }
  }, [user.user_id, showToast]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  async function handleCancelOrder(orderId) {
    try {
      await api.updateOrderStatus(orderId, "CANCELLED");
      if (showToast) showToast(`Order #${orderId} cancelled and stock restored.`);
      loadOrders();
    } catch (err) {
      if (showToast) showToast(err.message, "error");
    }
  }

  async function handleSubmitReview(e) {
    e.preventDefault();
    try {
      await api.submitReview({
        orderItemId: reviewItem.order_item_id,
        buyerId: user.user_id,
        rating,
        comment,
      });
      setReviewItem(null);
      setComment("");
      if (showToast) showToast("Review submitted!");
      loadOrders();
    } catch (err) {
      if (showToast) showToast(err.message, "error");
    }
  }

  return (
    <main className="max-w-5xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-3xl font-display font-bold text-ink">My Orders</h1>
          <p className="text-sm text-ink/70 mt-1">Track order lifecycle, receipts, and post reviews after delivery.</p>
        </div>
        <button
          type="button"
          onClick={loadOrders}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-line bg-white text-sm font-medium"
        >
          <RefreshCw className="w-4 h-4" /> Refresh
        </button>
      </div>

      {loading ? (
        <div className="h-32 bg-white border border-line rounded-2xl animate-pulse" />
      ) : orders.length === 0 ? (
        <div className="bg-white border border-line rounded-2xl p-12 text-center space-y-3">
          <Package className="w-10 h-10 text-soil mx-auto" />
          <h2 className="text-lg font-display font-bold">No orders yet</h2>
          <Link to="/buyer" className="inline-block px-5 py-2.5 rounded-xl bg-forest text-paper text-sm font-semibold">
            Browse Produce
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <article key={order.order_id} className="bg-white border border-line rounded-2xl p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-line/70">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="font-mono text-xs font-bold">ORDER #{order.order_id}</span>
                  <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${STATUS_STYLES[order.order_status]}`}>
                    {order.order_status}
                  </span>
                  <span className="text-xs text-ink/60">{formatDate(order.order_date)}</span>
                  <span className="text-xs font-mono bg-paper px-2 py-0.5 rounded border border-line">
                    {order.payment_method} ({order.payment_status})
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-lg font-mono font-bold text-forest">
                    {formatRupees(order.total_amount)}
                  </span>
                  {["PLACED", "PREORDERED"].includes(order.order_status) && (
                    <button
                      type="button"
                      onClick={() => handleCancelOrder(order.order_id)}
                      className="text-xs font-semibold text-rust hover:underline"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                {order.items.map((item) => (
                  <div key={item.order_item_id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <div>
                      <span className="font-semibold">{item.product_name}</span>{" "}
                      <span className="text-ink/70">
                        ({item.quantity} {item.unit} × {formatRupees(item.unit_price)}) — by {item.farmer_name}
                      </span>
                      {item.expected_available_date && (
                        <span className="ml-2 text-xs text-amber-800">
                          Expected: {formatDate(item.expected_available_date)}
                        </span>
                      )}
                    </div>

                    {order.order_status === "DELIVERED" && !item.has_review && (
                      <button
                        type="button"
                        onClick={() => {
                          setReviewItem(item);
                          setRating(5);
                        }}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-forest hover:underline"
                      >
                        <Star className="w-3.5 h-3.5" /> Leave Review
                      </button>
                    )}
                    {Boolean(item.has_review) && (
                      <span className="text-xs text-leaf font-medium">✓ Reviewed</span>
                    )}
                  </div>
                ))}
              </div>

              <p className="text-xs text-ink/60">
                Deliver to: {order.delivery_address}
                {order.receipt_file ? ` • Receipt: ${order.receipt_file}` : ""}
              </p>
            </article>
          ))}
        </div>
      )}

      <Modal isOpen={Boolean(reviewItem)} title={`Review ${reviewItem?.product_name}`} onClose={() => setReviewItem(null)}>
        <form onSubmit={handleSubmitReview} className="space-y-4">
          <div>
            <label htmlFor="rev-rating" className="block text-xs font-semibold mb-1">Rating (1 to 5)</label>
            <select
              id="rev-rating"
              value={rating}
              onChange={(e) => setRating(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl border border-line text-sm bg-white"
            >
              {[5, 4, 3, 2, 1].map((r) => (
                <option key={r} value={r}>{r} Star{r > 1 ? "s" : ""}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="rev-comment" className="block text-xs font-semibold mb-1">Your Feedback</label>
            <textarea
              id="rev-comment"
              rows="3"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="How was the freshness and delivery?"
              className="w-full px-3 py-2 rounded-xl border border-line text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setReviewItem(null)} className="px-4 py-2 rounded-xl border border-line text-sm">
              Cancel
            </button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-forest text-paper text-sm font-semibold">
              Submit Review
            </button>
          </div>
        </form>
      </Modal>
    </main>
  );
}

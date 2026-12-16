import { useState } from "react";
import { X, Trash2, Minus, Plus, ShoppingBag, Tag, FileText } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { api } from "../api";
import { formatRupees } from "../utils/formatters";

export default function CartDrawer({ isOpen, onClose, onOrderSuccess, showToast }) {
  const { user } = useAuth();
  const {
    regularItems,
    preorderItems,
    updateQuantity,
    removeFromCart,
    refreshCart,
  } = useCart();

  const [mode, setMode] = useState("regular"); // "regular" | "preorder"
  const [deliveryAddress, setDeliveryAddress] = useState(
    user?.address ? `${user.address}, ${user.city}` : user?.city || "Banur, Punjab"
  );
  const [paymentMethod, setPaymentMethod] = useState("COD");
  const [upiId, setUpiId] = useState("");
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [receipt, setReceipt] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  if (!isOpen) return null;

  const activeItems = mode === "preorder" ? preorderItems : regularItems;
  const subtotal = activeItems.reduce((sum, i) => sum + Number(i.price) * Number(i.quantity), 0);
  const discount = appliedCoupon ? (subtotal * appliedCoupon.discount_percent) / 100 : 0;
  const finalTotal = Math.max(1, subtotal - discount);

  async function handleApplyCoupon() {
    setError("");
    if (!couponInput.trim()) return;
    try {
      const coupon = await api.validateCoupon(couponInput.trim());
      setAppliedCoupon(coupon);
      if (showToast) showToast(`Coupon ${coupon.code} applied (${coupon.discount_percent}% off)!`);
    } catch (err) {
      setAppliedCoupon(null);
      setError(err.message);
    }
  }

  async function handleCheckout(e) {
    e.preventDefault();
    setError("");
    if (activeItems.length === 0) return;
    if (deliveryAddress.trim().length < 5) {
      setError("Please enter a complete delivery address.");
      return;
    }
    if (paymentMethod === "UPI" && !upiId.includes("@")) {
      setError("Please enter a valid UPI ID (e.g., name@upi).");
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.placeOrder({
        buyerId: user.user_id,
        buyerName: user.name,
        deliveryAddress: deliveryAddress.trim(),
        paymentMethod,
        upiId,
        couponCode: appliedCoupon?.code || null,
        isPreorder: mode === "preorder",
        items: activeItems.map((i) => ({
          productId: i.product_id,
          quantity: i.quantity,
        })),
      });

      setReceipt(res);
      setAppliedCoupon(null);
      setCouponInput("");
      await refreshCart();
      if (showToast) showToast(res.message);
      if (onOrderSuccess) onOrderSuccess();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-ink/40 backdrop-blur-xs">
      <aside aria-label="Shopping Cart" className="w-full max-w-md bg-paper h-full shadow-2xl flex flex-col border-l border-line">
        {/* Header */}
        <div className="px-5 py-4 border-b border-line flex items-center justify-between bg-white">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-forest" />
            <h2 className="text-lg font-display font-bold">Your Harvest Basket</h2>
          </div>
          <button
            type="button"
            onClick={() => {
              setReceipt(null);
              onClose();
            }}
            aria-label="Close cart"
            className="p-1.5 rounded-lg hover:bg-line/50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Receipt View after Checkout */}
        {receipt ? (
          <div className="p-5 flex-1 overflow-y-auto space-y-4">
            <div className="flex items-center gap-2 text-forest font-semibold">
              <FileText className="w-5 h-5" />
              <span>Invoice Saved ({receipt.receiptFile})</span>
            </div>
            <pre className="bg-white border border-line rounded-xl p-4 text-xs font-mono whitespace-pre-wrap overflow-x-auto">
              {receipt.receiptText}
            </pre>
            <button
              type="button"
              onClick={() => {
                setReceipt(null);
                onClose();
              }}
              className="w-full py-2.5 rounded-xl bg-forest text-paper font-semibold"
            >
              Done
            </button>
          </div>
        ) : (
          <>
            {/* Order Now vs Pre-Order Tabs */}
            <div className="grid grid-cols-2 border-b border-line bg-white text-xs font-semibold">
              <button
                type="button"
                onClick={() => setMode("regular")}
                className={`py-2.5 border-b-2 ${
                  mode === "regular" ? "border-forest text-forest" : "border-transparent text-ink/60"
                }`}
              >
                Order Now ({regularItems.length})
              </button>
              <button
                type="button"
                onClick={() => setMode("preorder")}
                className={`py-2.5 border-b-2 ${
                  mode === "preorder" ? "border-harvest text-ink" : "border-transparent text-ink/60"
                }`}
              >
                Pre-Orders ({preorderItems.length})
              </button>
            </div>

            {/* Cart Items */}
            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              {activeItems.length === 0 ? (
                <p className="text-center py-12 text-sm text-ink/60">
                  No {mode === "preorder" ? "pre-order" : "in-stock"} items in your basket.
                </p>
              ) : (
                activeItems.map((item) => (
                  <div
                    key={item.cart_item_id}
                    className="bg-white border border-line rounded-xl p-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-sm truncate">{item.product_name}</p>
                      <p className="text-xs text-ink/60">
                        {formatRupees(item.price)} / {item.unit} • {item.farmer_name}
                      </p>
                      <p className="text-xs font-mono font-semibold text-forest mt-1">
                        {formatRupees(item.price * item.quantity)}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.cart_item_id, item.quantity - 1)}
                        className="w-7 h-7 rounded-lg border border-line flex items-center justify-center"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-6 text-center font-mono text-sm">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.cart_item_id, item.quantity + 1)}
                        className="w-7 h-7 rounded-lg border border-line flex items-center justify-center"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.cart_item_id)}
                        className="p-1.5 text-ink/50 hover:text-rust"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Checkout Form */}
            {activeItems.length > 0 && (
              <form onSubmit={handleCheckout} className="p-5 border-t border-line bg-white space-y-3">
                {/* Coupon */}
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Tag className="w-3.5 h-3.5 text-ink/50 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value)}
                      placeholder="Coupon (e.g. HARVEST10)"
                      className="w-full pl-8 pr-3 py-2 rounded-xl border border-line text-xs"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleApplyCoupon}
                    className="px-3 py-2 rounded-xl border border-forest text-forest text-xs font-semibold"
                  >
                    Apply
                  </button>
                </div>

                {/* Delivery Address */}
                <div>
                  <label htmlFor="delivery-address" className="block text-xs font-semibold mb-1">
                    Delivery Address
                  </label>
                  <input
                    id="delivery-address"
                    type="text"
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-line text-xs bg-paper/40"
                  />
                </div>

                {/* Payment Method (COD vs UPI) */}
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod("COD")}
                    className={`py-2 rounded-xl border font-semibold ${
                      paymentMethod === "COD" ? "bg-forest text-paper border-forest" : "border-line"
                    }`}
                  >
                    Cash on Delivery
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentMethod("UPI")}
                    className={`py-2 rounded-xl border font-semibold ${
                      paymentMethod === "UPI" ? "bg-forest text-paper border-forest" : "border-line"
                    }`}
                  >
                    UPI Payment
                  </button>
                </div>

                {paymentMethod === "UPI" && (
                  <input
                    type="text"
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                    placeholder="Enter UPI ID (e.g., aarav@upi)"
                    className="w-full px-3 py-2 rounded-xl border border-line text-xs"
                  />
                )}

                {error && (
                  <p role="alert" className="text-xs text-rust bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                    {error}
                  </p>
                )}

                <div className="space-y-1 text-xs pt-1">
                  {appliedCoupon && (
                    <div className="flex justify-between text-leaf font-semibold">
                      <span>Discount ({appliedCoupon.code})</span>
                      <span>-{formatRupees(discount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-base font-bold">
                    <span>Total</span>
                    <span className="font-mono text-forest">{formatRupees(finalTotal)}</span>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 rounded-xl bg-forest text-paper font-semibold text-sm hover:bg-leaf disabled:opacity-50"
                >
                  {submitting
                    ? "Processing..."
                    : mode === "preorder"
                    ? "Confirm Pre-Order"
                    : "Confirm & Place Order"}
                </button>
              </form>
            )}
          </>
        )}
      </aside>
    </div>
  );
}

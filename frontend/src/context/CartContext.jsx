import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api } from "../api";
import { useAuth } from "./AuthContext";

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const { user } = useAuth();
  const [items, setItems] = useState([]);

  // Load persistent cart from MySQL whenever buyer logs in
  const refreshCart = useCallback(async () => {
    if (!user || user.role !== "buyer") {
      setItems([]);
      return;
    }
    try {
      const rows = await api.getCart(user.user_id);
      setItems(rows);
    } catch {
      setItems([]);
    }
  }, [user]);

  useEffect(() => {
    refreshCart();
  }, [refreshCart]);

  async function addToCart(product, qtyToAdd = 1, isPreorder = false) {
    if (!user) return;
    await api.addCartItem({
      userId: user.user_id,
      productId: product.product_id,
      quantity: qtyToAdd,
      isPreorder,
    });
    await refreshCart();
  }

  async function updateQuantity(cartItemId, newQuantity) {
    await api.updateCartItem(cartItemId, newQuantity);
    await refreshCart();
  }

  async function removeFromCart(cartItemId) {
    await api.deleteCartItem(cartItemId);
    await refreshCart();
  }

  const totalCount = useMemo(
    () => items.reduce((sum, item) => sum + Number(item.quantity), 0),
    [items]
  );

  const regularItems = useMemo(() => items.filter((i) => !i.is_preorder), [items]);
  const preorderItems = useMemo(() => items.filter((i) => Boolean(i.is_preorder)), [items]);

  return (
    <CartContext.Provider
      value={{
        items,
        regularItems,
        preorderItems,
        totalCount,
        addToCart,
        updateQuantity,
        removeFromCart,
        refreshCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  return useContext(CartContext);
}

import React, { useState, useEffect, useMemo } from "react";
import Navbar from "./components/Navbar";
import ShopPage from "./components/ShopPage";
import CartPage from "./components/CartPage";
import CheckoutPage from "./components/CheckoutPage";
import OrderConfirmation from "./components/OrderConfirmation";

const MAX_QUANTITY = 20;
const PAGES = ["shop", "cart", "checkout", "confirmation"];
const pageFromUrl = () => {
  const page = window.location.hash.replace("#/", "");
  return PAGES.includes(page) ? page : "shop";
};

// The cart keeps ids and quantities only. Prices always come from the server.
const readCart = (text) => {
  try {
    const saved = JSON.parse(text);
    if (!Array.isArray(saved)) return [];
    return saved.map(({ id, quantity }) => ({ id, quantity }));
  } catch {
    return [];
  }
};

export default function App() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activePage, setPage] = useState(pageFromUrl);
  const [toast, setToast] = useState("");
  const [lastOrder, setLastOrder] = useState(null);

  const [savedCart, setCart] = useState(() =>
    readCart(localStorage.getItem("store_cart"))
  );

  // FIX 4: add today's name and price to each saved id
  const cart = useMemo(
    () =>
      savedCart.flatMap((item) => {
        const product = products.find((p) => p.id === item.id);
        return product ? [{ ...product, quantity: item.quantity }] : [];
      }),
    [savedCart, products]
  );

  const [discount, setDiscount] = useState(null);

  // FIX 1: every page has its own address, so Back and Refresh work
  const setActivePage = (page) => {
    window.location.hash = `#/${page}`;
  };
  useEffect(() => {
    const onHashChange = () => setPage(pageFromUrl());
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  const loadProducts = () =>
    fetch("/api/products")
      .then((res) => res.json())
      .then(setProducts)
      .catch(() => {})
      .finally(() => setLoading(false));
  useEffect(() => {
    loadProducts();
  }, []);

  // FIX 2: when another tab changes the cart, use the new cart here too
  useEffect(() => {
    const onStorage = (event) => {
      if (event.key === "store_cart") setCart(readCart(event.newValue));
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  // Persist cart to localStorage
  useEffect(() => {
    localStorage.setItem("store_cart", JSON.stringify(savedCart));
  }, [savedCart]);

  const showToast = (message) => {
    setToast(message);
    setTimeout(() => setToast(""), 2400);
  };

  // Cart totals
  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const subtotal = useMemo(
    () =>
      Number(
        cart
          .reduce((sum, item) => sum + item.price * item.quantity, 0)
          .toFixed(2)
      ),
    [cart]
  );

  // Re-validate discount if subtotal changes
  useEffect(() => {
    if (!discount) return;
    if (cart.length === 0) {
      setDiscount(null);
      return;
    }

    fetch("/api/discount/validate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: discount.code, subtotal }),
    })
      .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (ok) {
          setDiscount(data);
        } else {
          setDiscount(null);
        }
      })
      .catch(() => {});
  }, [subtotal]);

  const discountAmount = discount ? discount.discountAmount : 0;
  const discountedSubtotal = Math.max(0, subtotal - discountAmount);
  const shipping =
    discountedSubtotal >= 75 || discountedSubtotal === 0 ? 0 : 8.0;
  const tax = Number((discountedSubtotal * 0.08).toFixed(2));
  const total = Number((discountedSubtotal + shipping + tax).toFixed(2));

  // Cart handlers
  const handleAddToCart = (product) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.id === product.id);
      if (existing) {
        return prev.map((item) =>
          item.id === product.id
            ? { ...item, quantity: Math.min(MAX_QUANTITY, item.quantity + 1) }
            : item
        );
      }
      return [...prev, { id: product.id, quantity: 1 }];
    });
    showToast(`Added "${product.name}" to cart`);
  };

  const handleUpdateQty = (id, newQty) => {
    if (newQty <= 0) {
      handleRemoveItem(id);
      return;
    }
    setCart((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, quantity: Math.min(MAX_QUANTITY, newQty) }
          : item
      )
    );
  };

  const handleRemoveItem = (id) => {
    setCart((prev) => prev.filter((item) => item.id !== id));
  };

  const handleApplyDiscount = async (code) => {
    try {
      const res = await fetch("/api/discount/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, subtotal }),
      });
      const data = await res.json();

      if (res.ok && data.valid) {
        setDiscount(data);
        return data;
      }
      return { valid: false, message: data.message || "Invalid discount code." };
    } catch {
      return { valid: false, message: "Could not reach server." };
    }
  };

  const handlePlaceOrder = async (customer) => {
    // FIX 5: keep the same key until we know the order went through
    const orderKey =
      sessionStorage.getItem("order_key") || crypto.randomUUID();
    sessionStorage.setItem("order_key", orderKey);

    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: cart.map(({ id, quantity }) => ({ id, quantity })),
          discountCode: discount?.code || null,
          customer,
          expectedTotal: total,
          orderKey,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        if (data.code === "TOTAL_CHANGED") {
          await loadProducts();
          if (discount) {
            const check = await handleApplyDiscount(discount.code);
            if (!check.valid) setDiscount(null);
          }
        }
        if (data.code === "ALREADY_PLACED") {
          sessionStorage.removeItem("order_key");
        }
        return { ok: false, error: data.error };
      }

      sessionStorage.removeItem("order_key");
      setLastOrder(data);
      setCart([]);
      setDiscount(null);
      setActivePage("confirmation");
      return { ok: true };
    } catch {
      return { ok: false, error: "We lost the connection. Press the button again. You will not be charged twice." };
    }
  };

  return (
    <>
      <Navbar
        activePage={activePage}
        onNavigate={setActivePage}
        cartCount={cartCount}
      />

      <main className="container main-content">
        {activePage === "shop" && (
          <ShopPage
            products={products}
            loading={loading}
            onAddToCart={handleAddToCart}
          />
        )}

        {loading && activePage !== "shop" && <p>Loading...</p>}

        {!loading && activePage === "cart" && (
          <CartPage
            cart={cart}
            subtotal={subtotal}
            discount={discount}
            shipping={shipping}
            tax={tax}
            total={total}
            onUpdateQty={handleUpdateQty}
            onRemoveItem={handleRemoveItem}
            onApplyDiscount={handleApplyDiscount}
            onClearDiscount={() => setDiscount(null)}
            onNavigate={setActivePage}
          />
        )}

        {!loading && activePage === "checkout" && (
          <CheckoutPage
            cart={cart}
            subtotal={subtotal}
            discount={discount}
            shipping={shipping}
            tax={tax}
            total={total}
            onPlaceOrder={handlePlaceOrder}
            onNavigate={setActivePage}
          />
        )}

        {activePage === "confirmation" && !lastOrder && (
          <p>There is no order to show here.</p>
        )}

        {activePage === "confirmation" && (
          <OrderConfirmation
            order={lastOrder}
            onContinueShopping={() => setActivePage("shop")}
          />
        )}
      </main>

      {toast && <div className="toast">{toast}</div>}
    </>
  );
}

import express from "express";
import cors from "cors";

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// Mock Product Database
const PRODUCTS = [
  {
    id: "prod_1",
    name: "Minimalist Wireless Headphones",
    category: "Audio",
    price: 149.0,
    badge: "Bestseller",
    description:
      "Active noise cancellation, 35-hour battery life, and ultra-soft memory foam ear cushions.",
    image:
      "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: "prod_2",
    name: "Matte Ceramic Pour-Over Set",
    category: "Home",
    price: 64.0,
    badge: "New",
    description:
      "Handcrafted stoneware dripper and carafe designed for smooth, balanced morning coffee.",
    image:
      "https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: "prod_3",
    name: "Mechanical Tactile Keyboard",
    category: "Workspace",
    price: 129.0,
    badge: null,
    description:
      "Compact 75% aluminum frame with hot-swappable tactile switches and dual Bluetooth/USB-C.",
    image:
      "https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: "prod_4",
    name: "Everyday Canvas Backpack",
    category: "Accessories",
    price: 89.0,
    badge: "Popular",
    description:
      "Water-resistant waxed canvas with a padded 16-inch laptop sleeve and hidden travel pocket.",
    image:
      "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: "prod_5",
    name: "Smart Ambient Desk Lamp",
    category: "Workspace",
    price: 78.0,
    badge: null,
    description:
      "Stepless dimming and warm-to-cool color temperature control with brushed aluminum finish.",
    image:
      "https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: "prod_6",
    name: "Chronograph Leather Watch",
    category: "Accessories",
    price: 195.0,
    badge: "Limited",
    description:
      "Sapphire crystal glass, Japanese quartz movement, and Italian vegetable-tanned leather strap.",
    image:
      "https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=600&q=80",
  },
];

// Discount Codes
const DISCOUNT_CODES = {
  SAVE10: { type: "percent", value: 10, minSubtotal: 0, label: "10% off" },
  WELCOME20: { type: "percent", value: 20, minSubtotal: 50, label: "20% off orders $50+" },
  FLAT15: { type: "fixed", value: 15, minSubtotal: 60, label: "$15 off orders $60+" },
};

// In-memory order store
const ORDERS = [];

// FIX 5: one key per checkout, so a retry finds the first order
const ORDERS_BY_KEY = new Map();
const MAX_QUANTITY = 20;

function calculateDiscount(codeInput, subtotal) {
  if (!codeInput || !codeInput.trim()) {
    return { valid: false, discountAmount: 0, message: "Please enter a discount code." };
  }

  const normalized = codeInput.trim().toUpperCase();
  const promo = DISCOUNT_CODES[normalized];

  if (!promo) {
    return { valid: false, discountAmount: 0, message: "Invalid discount code." };
  }

  if (subtotal < promo.minSubtotal) {
    return {
      valid: false,
      discountAmount: 0,
      message: `Code ${normalized} requires a minimum subtotal of $${promo.minSubtotal.toFixed(2)}.`,
    };
  }

  let discountAmount = 0;
  if (promo.type === "percent") {
    discountAmount = Number(((subtotal * promo.value) / 100).toFixed(2));
  } else {
    discountAmount = Math.min(subtotal, promo.value);
  }

  return {
    valid: true,
    code: normalized,
    label: promo.label,
    discountAmount,
    message: `Applied ${normalized} (${promo.label})`,
  };
}

// GET /api/products
app.get("/api/products", (req, res) => {
  res.json(PRODUCTS);
});

// POST /api/discount/validate
app.post("/api/discount/validate", (req, res) => {
  const { code, subtotal } = req.body;
  const numericSubtotal = Number(subtotal) || 0;
  const result = calculateDiscount(code, numericSubtotal);

  if (!result.valid) {
    return res.status(400).json(result);
  }

  res.json(result);
});

// POST /api/orders
app.post("/api/orders", (req, res) => {
  const { items, discountCode, customer, expectedTotal, orderKey } = req.body;

  if (typeof orderKey !== "string" || orderKey.length < 16) {
    return res.status(400).json({ error: "Missing order key." });
  }

  // FIX 5: same key again? Send back the first order. Do not make a new one.
  const request = JSON.stringify({ items, discountCode, customer });
  const earlier = ORDERS_BY_KEY.get(orderKey);
  if (earlier) {
    if (earlier.request === request) return res.json(earlier.order);
    return res.status(409).json({
      code: "ALREADY_PLACED",
      error: `Your earlier order ${earlier.order.orderId} already went through. Press the button again only if you want a second order.`,
    });
  }

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: "Your cart is empty." });
  }

  if (
    !customer ||
    !customer.fullName?.trim() ||
    !customer.email?.trim() ||
    !customer.address?.trim() ||
    !customer.city?.trim() ||
    !customer.zip?.trim()
  ) {
    return res.status(400).json({ error: "Please complete all required shipping fields." });
  }

  // Recalculate prices server-side so client tampering is prevented
  const verifiedItems = [];
  let subtotal = 0;

  for (const item of items) {
    const product = PRODUCTS.find((p) => p.id === item.id);
    const quantity = item.quantity;

    // FIX 3: refuse a bad quantity. Never guess a new one.
    if (!product || !Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY) {
      return res.status(400).json({ error: `Quantity must be a whole number from 1 to ${MAX_QUANTITY}.` });
    }

    const lineTotal = Number((product.price * quantity).toFixed(2));
    subtotal = Number((subtotal + lineTotal).toFixed(2));

    verifiedItems.push({
      id: product.id,
      name: product.name,
      price: product.price,
      quantity,
      image: product.image,
      lineTotal,
    });
  }

  let discountAmount = 0;
  let appliedCode = null;

  if (discountCode) {
    const discountResult = calculateDiscount(discountCode, subtotal);
    if (discountResult.valid) {
      discountAmount = discountResult.discountAmount;
      appliedCode = discountResult.code;
    }
  }

  const discountedSubtotal = Math.max(0, subtotal - discountAmount);
  const shipping = discountedSubtotal >= 75 || discountedSubtotal === 0 ? 0 : 8.0;
  const tax = Number((discountedSubtotal * 0.08).toFixed(2));
  const total = Number((discountedSubtotal + shipping + tax).toFixed(2));

  // FIX 4: the total on the button must match the total on the order
  if (expectedTotal !== total) {
    return res.status(409).json({
      code: "TOTAL_CHANGED",
      error: `The total is now $${total.toFixed(2)}. Please check it and try again.`,
    });
  }

  const order = {
    orderId: `ORD-${Math.random().toString(36).substring(2, 8).toUpperCase()}`,
    createdAt: new Date().toISOString(),
    items: verifiedItems,
    customer: {
      fullName: customer.fullName.trim(),
      email: customer.email.trim(),
      address: customer.address.trim(),
      city: customer.city.trim(),
      zip: customer.zip.trim(),
    },
    pricing: {
      subtotal,
      discountCode: appliedCode,
      discountAmount,
      shipping,
      tax,
      total,
    },
  };

  ORDERS.push(order);
  ORDERS_BY_KEY.set(orderKey, { request, order });
  res.status(201).json(order);
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});

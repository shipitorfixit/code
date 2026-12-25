import React, { useState, useMemo } from "react";

export default function ShopPage({ products, loading, onAddToCart }) {
  const [selectedCategory, setSelectedCategory] = useState("All");

  const categories = useMemo(() => {
    const unique = Array.from(new Set(products.map((p) => p.category)));
    return ["All", ...unique];
  }, [products]);

  const filteredProducts = useMemo(() => {
    if (selectedCategory === "All") return products;
    return products.filter((p) => p.category === selectedCategory);
  }, [products, selectedCategory]);

  if (loading) {
    return (
      <div className="empty-state">
        <p>Loading curated products...</p>
      </div>
    );
  }

  return (
    <div>
      <div className="shop-header">
        <div>
          <h1 className="shop-title">Everyday Essentials</h1>
          <p className="shop-subtitle">
            Thoughtfully designed goods for work, home, and travel.
          </p>
        </div>
        <div className="promo-banner">
          Use code <strong>SAVE10</strong> or <strong>WELCOME20</strong> at checkout
        </div>
      </div>

      <div className="filter-bar">
        {categories.map((cat) => (
          <button
            key={cat}
            className={`filter-chip ${selectedCategory === cat ? "active" : ""}`}
            onClick={() => setSelectedCategory(cat)}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="product-grid">
        {filteredProducts.map((product) => (
          <article key={product.id} className="product-card">
            <div className="product-image-wrap">
              <img
                src={product.image}
                alt={product.name}
                className="product-image"
                loading="lazy"
              />
              {product.badge && (
                <span className="product-badge">{product.badge}</span>
              )}
            </div>

            <div className="product-body">
              <span className="product-category">{product.category}</span>
              <h2 className="product-name">{product.name}</h2>
              <p className="product-desc">{product.description}</p>

              <div className="product-footer">
                <span className="product-price">
                  ${product.price.toFixed(2)}
                </span>
                <button
                  className="btn btn-primary"
                  onClick={() => onAddToCart(product)}
                >
                  + Add to Cart
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

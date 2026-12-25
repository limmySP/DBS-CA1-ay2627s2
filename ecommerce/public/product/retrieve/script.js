import { readCart, saveCart, updateCartCount } from "/shop/cart.js";
import { shopRequest, startMemberPage } from "/shop/session.js";

let allProducts = [];

document.addEventListener("DOMContentLoaded", () => {
  if (!startMemberPage()) return;
  updateCartCount();
  window.addEventListener("pageshow", updateCartCount);
  document.getElementById("searchInput").addEventListener("input", filterProducts);
  document.getElementById("categoryFilter").addEventListener("change", filterProducts);
  document.getElementById("sortFilter").addEventListener("change", filterProducts);
  document.getElementById("productGrid").addEventListener("click", addToCart);
  loadProducts();
});

// =============================================================
// TODO: Implement this function to create a comment
// This function should:
// 1. Read the review ID and comment text from the form
// 2. Send a POST request to /api/comment/create
// 3. Display a success or error message
// =============================================================
function createComment(reviewId) {
  // TODO: Students to implement this function
}

// =============================================================
// TODO: Implement this function to delete a comment
// This function should:
// 1. Read the comment ID from the form
// 2. Send a DELETE request to /api/comment/delete
// 3. Display a success or error message
// =============================================================
function deleteComment(commentId) {
  // TODO: Students to implement this function
}

async function loadProducts() {
  try {
    const { products } = await shopRequest("/api/product/retrieve/all");
    allProducts = products;
    filterProducts();
  } catch (error) {
    showError(error.message);
  }
}

function renderProducts(products) {
  const grid = document.getElementById("productGrid");
  const countEl = document.getElementById("productCount");

  countEl.textContent = `Showing ${products.length} product${products.length !== 1 ? "s" : ""}`;

  if (products.length === 0) {
    grid.innerHTML = `
      <div class="no-results">
        <div class="no-results-icon">🔍</div>
        <h3>No products found</h3>
        <p>Try adjusting your search or filter.</p>
      </div>`;
    return;
  }

  grid.innerHTML = products.map((p) => {
    const stock = Math.floor(Number(p.stockQuantity));
    const stockClass = stock < 1 ? "out" : stock < 20 ? "low" : "";
    const stockLabel = stock < 1 ? "Out of Stock" : `${stock} in stock`;
    return `
      <div class="product-card">
        <div class="product-image-wrapper">
          <div class="product-image-placeholder">🍶</div>
          <span class="product-type-badge">${p.productType || "Bottle"}</span>
        </div>
        <div class="product-body">
          <div class="product-name">${p.name}</div>
          <div class="product-description">${p.description || "No description available."}</div>
          <div class="product-country">🌏 Made in ${p.country || "N/A"}</div>
          <div class="product-meta">
            <span class="product-price">S$${parseFloat(p.unitPrice).toFixed(2)}</span>
            <span class="product-stock ${stockClass}">${stockLabel}</span>
          </div>
          <button class="btn-review" type="button" data-add-to-cart="${p.id}" ${stock < 1 ? "disabled" : ""}>Add to cart</button>
          <a class="product-review-link" href="/review/create?productId=${p.id}">Write a Review</a>
          <a class="product-review-link" href="/product/retrieve/detail/?id=${p.id}">View product reviews</a>
        </div>
      </div>`;
  }).join("");
}

function filterProducts() {
  const search = document.getElementById("searchInput").value.toLowerCase();
  const category = document.getElementById("categoryFilter").value;
  const sort = document.getElementById("sortFilter").value;

  let filtered = allProducts.filter((p) => {
    const matchSearch =
      (p.name || "").toLowerCase().includes(search) ||
      (p.description && p.description.toLowerCase().includes(search));
    const matchCategory = !category || p.productType === category;
    return matchSearch && matchCategory;
  });

  if (sort === "price-asc") filtered.sort((a, b) => a.unitPrice - b.unitPrice);
  else if (sort === "price-desc") filtered.sort((a, b) => b.unitPrice - a.unitPrice);
  else if (sort === "name-asc") filtered.sort((a, b) => (a.name || "").localeCompare(b.name || ""));

  renderProducts(filtered);
}

function addToCart(event) {
  const button = event.target.closest("[data-add-to-cart]");
  if (!button) return;

  const product = allProducts.find((item) => item.id === Number(button.dataset.addToCart));
  if (!product) return;
  const items = readCart();
  const item = items.find((entry) => entry.productId === product.id);
  const quantity = (item?.quantity || 0) + 1;
  const status = document.getElementById("cartStatus");
  if (quantity > Math.floor(Number(product.stockQuantity))) {
    status.textContent = "The available stock is already in your cart.";
    return;
  }

  if (item) item.quantity = quantity;
  else items.push({ productId: product.id, quantity });
  saveCart(items);
  status.textContent = `${product.name || `Product ${product.id}`} added to your cart.`;
}

function showError(msg) {
  const el = document.getElementById("message");
  el.textContent = msg;
  el.className = "message error";
}

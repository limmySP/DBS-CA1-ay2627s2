import { readCart, saveCart, updateCartCount } from "/shop/cart.js";
import { shopRequest, startMemberPage } from "/shop/session.js";

const priceFormat = new Intl.NumberFormat("en-SG", { style: "currency", currency: "SGD" });
const form = document.getElementById("checkoutForm");
const fields = document.getElementById("checkoutFields");
const submit = document.getElementById("placeOrder");
const empty = document.getElementById("emptyCart");
const itemsElement = document.getElementById("cartItems");
const itemTemplate = document.getElementById("cartItem");

let items = readCart();
let products = new Map();

function showStatus(message, type = "info") {
  const status = document.getElementById("checkoutStatus");
  status.textContent = message;
  status.dataset.type = type;
}

function updateSummary() {
  let total = 0;
  let canSubmit = items.length > 0;
  for (const item of items) {
    const product = products.get(item.productId);
    if (!product || item.quantity > Math.floor(Number(product.stockQuantity))) canSubmit = false;
    if (product) total += Number(product.unitPrice) * item.quantity;
  }
  document.getElementById("orderTotal").textContent = priceFormat.format(total);
  submit.disabled = !canSubmit;
}

function renderItem(item) {
  const card = itemTemplate.content.cloneNode(true);
  const product = products.get(item.productId);
  const name = product?.name || `Product ${item.productId}`;
  const stock = product ? Math.floor(Number(product.stockQuantity)) : 0;
  const quantity = card.querySelector("[data-quantity]");
  const remove = card.querySelector("[data-remove]");
  const stockLabel = card.querySelector("[data-stock]");

  card.querySelector("[data-name]").textContent = name;
  card.querySelector("[data-price]").textContent = product ? `${priceFormat.format(product.unitPrice)} each` : "Unavailable";
  quantity.value = item.quantity;
  quantity.max = stock;
  quantity.disabled = stock < 1;
  quantity.setAttribute("aria-label", `Quantity for ${name}`);
  remove.setAttribute("aria-label", `Remove ${name} from cart`);

  function updateStockLabel() {
    if (stock < 1) {
      stockLabel.textContent = "Out of stock";
    } else if (item.quantity > stock) {
      stockLabel.textContent = `Only ${stock} left in stock`;
    } else {
      stockLabel.textContent = "";
    }
  }
  updateStockLabel();

  quantity.addEventListener("change", () => {
    if (!quantity.validity.valid) {
      quantity.value = item.quantity;
      return;
    }
    item.quantity = quantity.valueAsNumber;
    saveCart(items);
    showStatus("");
    updateStockLabel();
    updateSummary();
  });
  remove.addEventListener("click", () => {
    items = items.filter((entry) => entry.productId !== item.productId);
    saveCart(items);
    showStatus("");
    renderCart();
  });
  return card;
}

function renderCart() {
  empty.hidden = items.length > 0;
  form.hidden = items.length === 0;
  itemsElement.replaceChildren(...items.map(renderItem));
  updateSummary();
}

async function loadStock() {
  const data = await shopRequest("/api/product/retrieve/all");
  products = new Map(data.products.map((product) => [product.id, product]));
  renderCart();
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (fields.disabled || submit.disabled) return;
  fields.disabled = true;
  submit.textContent = "Placing order…";
  showStatus("");

  try {
    const { order } = await shopRequest("/api/order/checkout", { method: "POST", body: { items } });
    items = [];
    saveCart(items);
    form.hidden = true;
    document.getElementById("orderDetails").textContent = `Order #${order.id} · Packing · ${priceFormat.format(order.total)}`;
    document.getElementById("orderConfirmation").hidden = false;
    document.getElementById("orderHeading").focus();
  } catch (error) {
    showStatus(error.message, "error");
    await loadStock().catch(() => {});
  } finally {
    fields.disabled = false;
    submit.textContent = "Place order";
  }
});

if (startMemberPage()) {
  updateCartCount();
  if (items.length === 0) renderCart();
  else {
    showStatus("Loading your cart…");
    loadStock().then(() => showStatus("")).catch((error) => showStatus(error.message, "error"));
  }
}

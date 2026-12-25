function cartKey() {
  return `hydromaxCart:${localStorage.getItem("memberId")}`;
}

export function readCart() {
  try {
    const items = JSON.parse(sessionStorage.getItem(cartKey()) || "[]");
    if (!Array.isArray(items)) return [];
    return items.filter((item) => Number.isInteger(item?.productId) && item.productId > 0 &&
      Number.isInteger(item?.quantity) && item.quantity > 0);
  } catch {
    return [];
  }
}

export function saveCart(items) {
  sessionStorage.setItem(cartKey(), JSON.stringify(items));
  updateCartCount();
}

export function updateCartCount() {
  const link = document.getElementById("cartLink");
  if (!link) return;
  const count = readCart().reduce((total, item) => total + item.quantity, 0);
  link.textContent = count ? `Checkout (${count})` : "Checkout";
}

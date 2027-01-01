import { bindReviewForm, reviewRequest, showReviewMessage, startReviewPage } from "/review/shared.js";

startReviewPage(async () => {
  const form = document.getElementById("reviewForm");
  const productSelect = document.getElementById("productId");
  const selectedProductId = new URLSearchParams(window.location.search).get("productId");

  showReviewMessage("Loading products…");
  const { products } = await reviewRequest("/api/review/eligible-products");
  if (products.length === 0) {
    showReviewMessage("You have no unreviewed products from completed orders.");
    return;
  }

  for (const product of products) {
    const name = product.name || "Product";
    const option = new Option(`${name} (#${product.id})`, product.id);
    productSelect.add(option);
  }
  if (products.some((product) => String(product.id) === selectedProductId)) {
    productSelect.value = selectedProductId;
  }

  bindReviewForm(form, {
    action: (fields) => reviewRequest("/api/review/create", {
      method: "POST",
      body: {
        productId: Number(fields.get("productId")),
        rating: Number(fields.get("rating")),
        reviewText: fields.get("reviewText"),
      },
    }),
    pendingLabel: "Posting…",
    successMessage: "Your review was posted.",
  });
  form.querySelector("fieldset").disabled = false;
  const unavailableProduct = selectedProductId && !productSelect.value;
  showReviewMessage(unavailableProduct ? "Choose an eligible product from the list." : "");
});

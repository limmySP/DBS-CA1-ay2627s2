import { bindReviewForm, getSelectedReview, reviewRequest, showReviewMessage, startReviewPage } from "/review/shared.js";

startReviewPage(async () => {
  showReviewMessage("Loading your review…");
  const review = await getSelectedReview();
  const form = document.getElementById("reviewForm");

  document.getElementById("productName").textContent = review.productName || `Product ${review.productId}`;
  document.getElementById("rating").textContent = `${review.rating} out of 5`;
  document.getElementById("reviewText").textContent = review.reviewText;

  bindReviewForm(form, {
    action: () => reviewRequest(`/api/review/delete/${review.id}`, { method: "DELETE" }),
    pendingLabel: "Deleting…",
    successMessage: "Your review was deleted.",
  });
  form.hidden = false;
  showReviewMessage("");
});

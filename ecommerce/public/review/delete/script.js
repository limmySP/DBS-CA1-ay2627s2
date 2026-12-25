import { bindReviewForm, getSelectedReview, renderRating, reviewRequest, showReviewMessage, startReviewPage } from "/review/shared.js";

startReviewPage(async () => {
  showReviewMessage("Loading your review…");
  const review = await getSelectedReview();
  const form = document.getElementById("reviewForm");

  document.getElementById("productName").textContent = review.productName || `Product ${review.productId}`;
  document.getElementById("reviewId").textContent = `Review ID ${review.id}`;
  renderRating(document.getElementById("rating"), review.rating);
  document.getElementById("reviewText").textContent = review.reviewText;

  bindReviewForm(form, {
    action: () => reviewRequest(`/api/review/delete/${review.id}`, { method: "DELETE" }),
    pendingLabel: "Deleting…",
    successMessage: "Your review was deleted.",
  });
  form.hidden = false;
  showReviewMessage("");
});

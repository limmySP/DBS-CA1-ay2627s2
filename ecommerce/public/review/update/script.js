import { bindReviewForm, getSelectedReview, reviewRequest, showReviewMessage, startReviewPage } from "/review/shared.js";

startReviewPage(async () => {
  showReviewMessage("Loading your review…");
  const review = await getSelectedReview();
  const form = document.getElementById("reviewForm");

  document.getElementById("productName").textContent = review.productName || `Product ${review.productId}`;
  document.getElementById("reviewId").textContent = `Review ID ${review.id}`;
  document.getElementById("rating").value = review.rating;
  document.getElementById("reviewText").value = review.reviewText;

  bindReviewForm(form, {
    action: (fields) => reviewRequest(`/api/review/update/${review.id}`, {
      method: "PUT",
      body: {
        rating: Number(fields.get("rating")),
        reviewText: fields.get("reviewText"),
      },
    }),
    pendingLabel: "Saving…",
    successMessage: "Your review was updated.",
  });
  form.hidden = false;
  showReviewMessage("");
});

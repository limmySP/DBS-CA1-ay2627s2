import { renderRating, renderReviewDate, reviewRequest, showReviewMessage, startReviewPage } from "/review/shared.js";

function renderReview(template, review) {
  const card = template.content.cloneNode(true);
  const productName = review.productName || `Product ${review.productId}`;
  card.querySelector("[data-product]").textContent = productName;
  card.querySelector("[data-id]").textContent = `Review ID ${review.id}`;
  card.querySelector("[data-text]").textContent = review.reviewText;
  renderRating(card.querySelector("[data-rating]"), review.rating);
  renderReviewDate(card.querySelector("[data-date]"), review.updatedAt);

  const editLink = card.querySelector("[data-edit]");
  editLink.href = `/review/update?id=${review.id}`;
  editLink.setAttribute("aria-label", `Update review for ${productName}`);
  const deleteLink = card.querySelector("[data-delete]");
  deleteLink.href = `/review/delete?id=${review.id}`;
  deleteLink.setAttribute("aria-label", `Delete review for ${productName}`);
  return card;
}

startReviewPage(async () => {
  showReviewMessage("Loading your reviews…");
  const { reviews } = await reviewRequest("/api/review/retrieve/all");
  const list = document.getElementById("reviewList");
  const template = document.getElementById("reviewCard");

  document.getElementById("emptyReviews").hidden = reviews.length > 0;
  list.replaceChildren(...reviews.map((review) => renderReview(template, review)));

  const notice = sessionStorage.getItem("reviewNotice");
  sessionStorage.removeItem("reviewNotice");
  showReviewMessage(notice || "", "success");
});

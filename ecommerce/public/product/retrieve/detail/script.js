import { renderRating, renderReviewDate, reviewRequest, showReviewMessage, startReviewPage } from "/review/shared.js";

const priceFormat = new Intl.NumberFormat("en-SG", { style: "currency", currency: "SGD" });
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });

function renderProduct(product) {
  document.getElementById("productName").textContent = product.name || `Product ${product.id}`;
  document.getElementById("productDescription").textContent = product.description || "";
  document.getElementById("productPrice").textContent = priceFormat.format(product.unitPrice);
  document.getElementById("productCountry").textContent = product.country || "Unavailable";
  document.getElementById("productType").textContent = product.productType || "Unavailable";
  document.getElementById("productManufacturedOn").textContent = product.manufacturedOn
    ? dateFormat.format(new Date(product.manufacturedOn))
    : "Unavailable";
  document.getElementById("writeReview").href = `/review/create?productId=${product.id}`;

  if (product.imageUrl) {
    const image = document.getElementById("productImage");
    image.addEventListener("load", () => { image.hidden = false; }, { once: true });
    image.src = product.imageUrl;
  }
  document.getElementById("productDetails").hidden = false;
}

function renderComments(card, template, comments) {
  if (comments.length === 0) return;

  const commentElements = new Map();
  // Build all the comments first so replies can find their parent.
  for (const comment of comments) {
    const item = template.content.firstElementChild.cloneNode(true);
    item.querySelector("[data-author]").textContent = comment.memberUsername;
    item.querySelector("[data-text]").textContent = comment.commentText;
    commentElements.set(comment.id, item);
  }

  const commentList = card.querySelector("[data-comments]");
  for (const comment of comments) {
    const parent = commentElements.get(comment.parentCommentId);
    const list = parent ? parent.querySelector("[data-replies]") : commentList;
    list.append(commentElements.get(comment.id));
    list.hidden = false;
  }
  card.querySelector("[data-empty-comments]").hidden = true;
}

function renderReviews(reviews) {
  const list = document.getElementById("reviewList");
  const reviewTemplate = document.getElementById("reviewCard");
  const commentTemplate = document.getElementById("reviewComment");

  for (const review of reviews) {
    const card = reviewTemplate.content.cloneNode(true);
    card.querySelector("[data-author]").textContent = review.memberUsername;
    card.querySelector("[data-text]").textContent = review.reviewText;
    renderRating(card.querySelector("[data-rating]"), review.rating);
    renderReviewDate(card.querySelector("[data-date]"), review.updatedAt);
    renderComments(card, commentTemplate, review.comments);
    list.append(card);
  }
  document.getElementById("emptyReviews").hidden = reviews.length > 0;
}

startReviewPage(async () => {
  const id = new URLSearchParams(window.location.search).get("id");
  if (!/^[1-9]\d*$/.test(id || "")) throw new Error("Choose a product from the catalog first.");

  showReviewMessage("Loading product reviews…");
  const { product, reviews } = await reviewRequest(`/api/product/retrieve/${id}`);
  renderProduct(product);
  renderReviews(reviews);
  showReviewMessage("");
});

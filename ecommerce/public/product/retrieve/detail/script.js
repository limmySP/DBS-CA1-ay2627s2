import { renderRating, renderReviewDate, reviewRequest, showReviewMessage, startReviewPage } from "/review/shared.js";

const priceFormat = new Intl.NumberFormat("en-SG", { style: "currency", currency: "SGD" });
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });
const productId = new URLSearchParams(window.location.search).get("id");
let openForm;
let savingComment = false;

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

async function saveComment(action, message) {
  if (savingComment) return;
  savingComment = true;
  try {
    await action();
    openForm?.remove();
    openForm = null;
    await refreshReviews();
    showReviewMessage(message, "success");
  } catch (error) {
    showReviewMessage(error.message, "error");
  } finally {
    savingComment = false;
  }
}

function showCommentForm(slot, reviewId, parentComment) {
  if (savingComment) return;
  openForm?.remove();
  const template = document.getElementById("commentForm");
  const form = template.content.firstElementChild.cloneNode(true);
  if (parentComment) {
    form.querySelector("[data-comment-label]").textContent = `Reply to ${parentComment.memberUsername}`;
  }
  form.querySelector("[data-cancel]").addEventListener("click", () => {
    form.remove();
    openForm = null;
  });
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const commentText = new FormData(form).get("commentText");
    const fields = form.querySelector("fieldset");
    fields.disabled = true;
    await saveComment(() => reviewRequest("/api/comment/create", {
      method: "POST",
      body: { reviewId, commentText, parentCommentId: parentComment?.id ?? null },
    }), "Comment posted.");
    fields.disabled = false;
  });
  slot.append(form);
  openForm = form;
  form.querySelector("textarea").focus();
}

function renderComments(card, template, review) {
  const username = localStorage.getItem("username");
  const ownReview = review.memberId === Number(localStorage.getItem("memberId"));
  const addComment = card.querySelector("[data-add-comment]");
  const formSlot = card.querySelector("[data-form-slot]");
  addComment.hidden = ownReview;
  addComment.addEventListener("click", () => showCommentForm(formSlot, review.id));

  const comments = review.comments;
  if (comments.length === 0) return;

  const commentElements = new Map();
  // Build all the comments first so replies can find their parent.
  for (const comment of comments) {
    const item = template.content.firstElementChild.cloneNode(true);
    item.querySelector("[data-author]").textContent = comment.memberUsername || "Deleted comment";
    const text = item.querySelector("[data-text]");
    text.textContent = comment.commentText;
    text.hidden = !comment.memberUsername;
    if (comment.memberUsername) {
      const ownComment = comment.memberUsername === username;
      const reply = item.querySelector("[data-reply]");
      reply.hidden = ownReview && ownComment;
      reply.addEventListener("click", () => showCommentForm(item.querySelector("[data-form-slot]"), review.id, comment));

      const remove = item.querySelector("[data-delete-comment]");
      remove.hidden = !ownComment;
      remove.addEventListener("click", () => {
        if (!savingComment && window.confirm("Delete this comment?")) {
          saveComment(() => reviewRequest(`/api/comment/delete/${comment.id}`, { method: "DELETE" }), "Comment deleted.");
        }
      });
    }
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
  list.replaceChildren();
  const reviewTemplate = document.getElementById("reviewCard");
  const commentTemplate = document.getElementById("reviewComment");

  for (const review of reviews) {
    const card = reviewTemplate.content.cloneNode(true);
    card.querySelector("[data-author]").textContent = review.memberUsername;
    card.querySelector("[data-text]").textContent = review.reviewText;
    renderRating(card.querySelector("[data-rating]"), review.rating);
    renderReviewDate(card.querySelector("[data-date]"), review.updatedAt);
    renderComments(card, commentTemplate, review);
    list.append(card);
  }
  document.getElementById("emptyReviews").hidden = reviews.length > 0;
}

async function refreshReviews() {
  const { product, reviews } = await reviewRequest(`/api/product/retrieve/${productId}`);
  if (document.getElementById("productDetails").hidden) renderProduct(product);
  renderReviews(reviews);
}

startReviewPage(async () => {
  if (!/^[1-9]\d*$/.test(productId || "")) throw new Error("Choose a product from the catalog first.");
  showReviewMessage("Loading product reviews…");
  await refreshReviews();
  showReviewMessage("");
});

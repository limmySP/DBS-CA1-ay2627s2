import { shopRequest as reviewRequest, startMemberPage } from "/shop/session.js";

export { reviewRequest };

const myReviewsPath = "/review/retrieve/all";
const dateTimeFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "medium" });

export function renderRating(element, rating) {
  const stars = document.createElement("span");
  stars.className = "review-stars";
  stars.setAttribute("aria-hidden", "true");
  stars.textContent = "★".repeat(rating) + "☆".repeat(5 - rating);
  element.replaceChildren(stars, `${rating} out of 5`);
}

export function renderReviewDate(element, value) {
  const date = new Date(value);
  if (value && Number.isFinite(date.getTime())) {
    const time = element.querySelector("time");
    time.dateTime = date.toISOString();
    time.textContent = dateTimeFormat.format(date);
    element.hidden = false;
  }
}

export function showReviewMessage(message, type = "info") {
  const status = document.getElementById("reviewStatus");
  status.textContent = message;
  status.dataset.type = type;
}

export function startReviewPage(loadPage) {
  if (!startMemberPage()) return;
  loadPage().catch((error) => showReviewMessage(error.message, "error"));
}

export async function getSelectedReview() {
  const id = new URLSearchParams(window.location.search).get("id");
  if (!id) throw new Error("Choose a review from My Reviews first.");

  const { reviews } = await reviewRequest("/api/review/retrieve/all");
  const review = reviews.find((item) => String(item.id) === id);
  if (!review) throw new Error("This review is no longer available in My Reviews.");
  return review;
}

export function bindReviewForm(form, { action, pendingLabel, successMessage }) {
  const fields = form.querySelector("fieldset");
  const button = form.querySelector("button[type='submit']");
  const label = button.textContent;

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (fields.disabled) return;

    const data = new FormData(form);
    fields.disabled = true;
    button.textContent = pendingLabel;
    showReviewMessage("");

    try {
      await action(data);
      sessionStorage.setItem("reviewNotice", successMessage);
      window.location.assign(myReviewsPath);
    } catch (error) {
      showReviewMessage(error.message, "error");
      fields.disabled = false;
      button.textContent = label;
    }
  });
}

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

function signOut() {
  localStorage.clear();
  sessionStorage.removeItem("reviewNotice");
  window.location.replace("/auth/login");
}

export function showReviewMessage(message, type = "info") {
  const status = document.getElementById("reviewStatus");
  status.textContent = message;
  status.dataset.type = type;
}

export function startReviewPage(loadPage) {
  if (!localStorage.getItem("token")) {
    signOut();
    return;
  }
  document.getElementById("navUsername").textContent = localStorage.getItem("username") || "Member";
  document.getElementById("logout").addEventListener("click", signOut);
  loadPage().catch((error) => showReviewMessage(error.message, "error"));
}

export async function reviewRequest(path, { method = "GET", body } = {}) {
  const headers = { Authorization: `Bearer ${localStorage.getItem("token")}` };
  if (body !== undefined) headers["Content-Type"] = "application/json";

  let response;
  try {
    response = await fetch(path, { method, headers, body: JSON.stringify(body) });
  } catch {
    throw new Error("Could not connect to the shop. Please try again.");
  }
  const data = await response.json().catch(() => ({}));
  if (response.status === 401 || (response.status === 403 && data.message === "Invalid or expired token.")) {
    signOut();
    throw new Error("Please sign in again.");
  }
  if (!response.ok || !data.success) {
    throw new Error(data.message || "The request could not be completed. Please try again.");
  }
  return data;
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

export function signOut() {
  localStorage.clear();
  sessionStorage.removeItem("reviewNotice");
  window.location.replace("/auth/login");
}

export function startMemberPage() {
  if (!localStorage.getItem("token")) {
    signOut();
    return false;
  }
  document.getElementById("navUsername").textContent = localStorage.getItem("username") || "Member";
  document.getElementById("logout").addEventListener("click", signOut);
  return true;
}

export async function shopRequest(path, { method = "GET", body } = {}) {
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

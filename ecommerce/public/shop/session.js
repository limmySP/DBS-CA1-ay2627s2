export function signOut() {
  localStorage.clear();
  sessionStorage.removeItem("reviewNotice");
  window.location.replace("/auth/login");
}

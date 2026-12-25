import { updateCartCount } from "/shop/cart.js";
import { signOut } from "/shop/session.js";

function updateNavigation() {
  const signedIn = Boolean(localStorage.getItem("token"));
  document.getElementById("guestLinks").hidden = signedIn;
  document.getElementById("memberLinks").hidden = !signedIn;
  document.getElementById("adminLink").hidden = localStorage.getItem("role") !== "1";
  if (signedIn) updateCartCount();
}

document.getElementById("logout").addEventListener("click", signOut);
window.addEventListener("pageshow", updateNavigation);
updateNavigation();

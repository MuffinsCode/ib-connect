import {
  signInWithEmailAndPassword,
  signOut
} from "firebase/auth";
import {
  auth
} from "./firebase.js";

const form = document.getElementById("founder-login-form");
if (form) {
  const message = document.getElementById("founder-login-message");
  const button = form.querySelector('button[type="submit"]');

  const showMessage = (text, isError = false) => {
    message.textContent = text;
    message.className = isError ? "form-message error" : "form-message";
  };

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;

    const email = form.elements.email.value.trim();
    const password = form.elements.password.value;
    button.disabled = true;
    button.textContent = "Signing in…";
    showMessage("");

    try {
      const credential = await signInWithEmailAndPassword(auth, email, password);
      const token = await credential.user.getIdTokenResult(true);

      if (token.claims.role !== "founder_admin") {
        await signOut(auth);
        throw new Error("This account is not authorized for Founder administration.");
      }

      window.location.replace("./founder-dashboard.html");
    } catch (error) {
      const messages = {
        "auth/invalid-credential": "The email or password is incorrect.",
        "auth/invalid-email": "Enter a valid email address.",
        "auth/too-many-requests": "Too many attempts. Wait a while and try again.",
        "auth/network-request-failed": "Network error. Check your internet connection."
      };
      showMessage(messages[error.code] || error.message || "Unable to sign in. Please try again.", true);
      button.disabled = false;
      button.textContent = "Admin sign in";
    }
  });
}
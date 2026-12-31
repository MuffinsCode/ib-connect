import {
  sendPasswordResetEmail
} from "firebase/auth";
import {
  auth
} from "./firebase.js";

document.querySelectorAll("[data-password-reset]").forEach((trigger) => {
  trigger.addEventListener("click", async () => {
    const form = document.getElementById(trigger.dataset.form);
    const email = form ?.elements.email ?.value.trim();

    if (!email) {
      window.alert("Enter your email address first, then select Forgot password.");
      form ?.elements.email ?.focus();
      return;
    }

    trigger.disabled = true;
    const originalText = trigger.textContent;
    trigger.textContent = "Sending…";

    try {
      await sendPasswordResetEmail(auth, email);
      window.alert("If an account exists for that email, a password reset link has been sent. Please check your inbox and spam folder.");
    } catch (error) {
      console.error("Password reset request failed:", error);
      const messages = {
        "auth/invalid-email": "Please enter a valid email address.",
        "auth/too-many-requests": "Too many requests. Please wait a little and try again.",
        "auth/network-request-failed": "Network error. Check your internet connection and try again.",
        "auth/operation-not-allowed": "Password reset is currently unavailable. Please contact IB Connect support."
      };
      window.alert(messages[error.code] || "We couldn't send a reset link right now. Please try again or contact support.");
    } finally {
      trigger.disabled = false;
      trigger.textContent = originalText;
    }
  });
});
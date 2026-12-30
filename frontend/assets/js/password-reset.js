import { sendPasswordResetEmail } from "firebase/auth";
import { auth } from "./firebase.js";

document.querySelectorAll("[data-password-reset]").forEach((trigger) => {
  trigger.addEventListener("click", async () => {
    const form = document.getElementById(trigger.dataset.form);
    const message = document.getElementById(trigger.dataset.message);
    const email = form?.elements.email?.value.trim();

    if (!email) {
      if (message) {
        message.textContent = "Enter your email address above, then select Forgot password.";
        message.className = "login-message is-error";
      }
      form?.elements.email?.focus();
      return;
    }

    trigger.disabled = true;
    const originalText = trigger.textContent;
    trigger.textContent = "Sending reset link…";
    if (message) {
      message.textContent = "";
      message.className = "login-message";
    }

    try {
      await sendPasswordResetEmail(auth, email);
      if (message) {
        message.textContent = "If an account exists for that email, a password reset link has been sent. Check your inbox and spam folder.";
        message.className = "login-message is-success";
      }
    } catch (error) {
      console.error("Password reset request failed:", error);
      const messages = {
        "auth/invalid-email": "Enter a valid email address.",
        "auth/too-many-requests": "Too many requests. Please wait a little and try again.",
        "auth/network-request-failed": "Network error. Check your internet connection and try again.",
        "auth/operation-not-allowed": "Password reset is currently unavailable. Please contact IB Connect support."
      };
      if (message) {
        message.textContent = messages[error.code] || "We couldn't send a reset link right now. Please try again or contact support.";
        message.className = "login-message is-error";
      }
    } finally {
      trigger.disabled = false;
      trigger.textContent = originalText;
    }
  });
});

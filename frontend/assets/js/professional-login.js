import { signInWithEmailAndPassword, signOut } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { auth, db } from "./firebase.js";

const form = document.getElementById("professional-login-form");
if (form) {
  const message = document.getElementById("professional-login-message");
  const button = form.querySelector('button[type="submit"]');

  function showMessage(text, type = "error") {
    message.textContent = text;
    message.className = "login-message" + (type ? " is-" + type : "");
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;

    button.disabled = true;
    button.textContent = "Signing in…";
    showMessage("", "");

    let signedInUser = null;
    try {
      const credential = await signInWithEmailAndPassword(
        auth,
        form.elements.email.value.trim(),
        form.elements.password.value
      );
      signedInUser = credential.user;

      const [userSnapshot, professionalSnapshot] = await Promise.all([
        getDoc(doc(db, "users", signedInUser.uid)),
        getDoc(doc(db, "professionals", signedInUser.uid))
      ]);

      if (!userSnapshot.exists()) {
        throw new Error("We couldn't find a professional account linked to this login.");
      }

      const account = userSnapshot.data();
      const professional = professionalSnapshot.exists() ? professionalSnapshot.data() : null;

      if (account.role !== "professional") {
        throw new Error("This account is not registered as an IB Connect professional.");
      }
      if (account.accountStatus === "pending") {
        throw new Error("Your application is still awaiting Founder approval.");
      }
      if (account.accountStatus === "rejected" || professional?.verificationStatus === "rejected") {
        throw new Error("Your application was not approved. Please contact IB Connect support.");
      }
      if (account.accountStatus !== "active" || !professional ||
          professional.accountStatus !== "active" ||
          professional.verificationStatus !== "approved") {
        throw new Error("Your professional account is not active yet. Please contact support if you believe this is an error.");
      }

      window.location.replace("./professional-dashboard.html");
    } catch (error) {
      console.error("Professional sign-in failed:", error);
      if (signedInUser) {
        try { await signOut(auth); } catch (signOutError) {
          console.error("Could not clear unauthorized session:", signOutError);
        }
      }

      const messages = {
        "auth/invalid-credential": "The email or password is incorrect.",
        "auth/invalid-email": "Enter a valid email address.",
        "auth/user-disabled": "This account has been disabled. Contact support.",
        "auth/too-many-requests": "Too many attempts. Please wait a while and try again.",
        "auth/network-request-failed": "Network error. Check your internet connection."
      };
      showMessage(messages[error.code] || error.message || "Unable to sign in. Please try again.");
      button.disabled = false;
      button.textContent = "Sign in";
    }
  });
}

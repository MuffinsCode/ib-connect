import { onAuthStateChanged, signOut } from "firebase/auth";
import { auth } from "./firebase.js";

const loginUrl = "./founder-login.html";
const main = document.querySelector("main");

if (main) main.hidden = true;

onAuthStateChanged(auth, async (user) => {
  if (!user) {
    window.location.replace(loginUrl);
    return;
  }

  try {
    const token = await user.getIdTokenResult(true);
    if (token.claims.role !== "founder_admin") {
      await signOut(auth);
      window.location.replace(loginUrl);
      return;
    }

    if (main) main.hidden = false;

    // Delegate the event because shared-nav.js replaces the header markup.
    document.addEventListener("click", async (event) => {
      const button = event.target.closest("#founder-sign-out");
      if (!button || button.disabled) return;

      button.disabled = true;
      button.textContent = "Signing out…";
      try {
        await signOut(auth);
        window.location.replace(loginUrl);
      } catch (error) {
        console.error("Founder sign-out failed:", error);
        button.disabled = false;
        button.textContent = "Try again";
      }
    });
  } catch (error) {
    console.error("Founder access verification failed:", error);
    if (main) {
      main.hidden = false;
      main.innerHTML = '<section class="section"><div class="container"><div class="card"><h1>Unable to verify access</h1><p role="alert">We could not verify your Founder permissions. Check your connection and sign in again.</p><a class="btn btn-primary" href="./founder-login.html">Return to Founder login</a></div></div></section>';
    }
  }
});

import { onAuthStateChanged, signOut } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { auth, db } from "./firebase.js";

const loginUrl = "./professional-login.html";

async function verifyProfessional(user) {
  const [userSnapshot, professionalSnapshot] = await Promise.all([
    getDoc(doc(db, "users", user.uid)),
    getDoc(doc(db, "professionals", user.uid))
  ]);

  if (!userSnapshot.exists() || !professionalSnapshot.exists()) return null;

  const account = userSnapshot.data();
  const professional = professionalSnapshot.data();
  const allowed = account.role === "professional" &&
    account.accountStatus === "active" &&
    professional.accountStatus === "active" &&
    professional.verificationStatus === "approved";

  return allowed ? { account, professional } : null;
}

function hideProtectedPage() {
  document.documentElement.classList.add("auth-pending");
}

function revealProtectedPage() {
  document.documentElement.classList.remove("auth-pending");
}

async function verifyAndReveal(user) {
  if (!user) {
    window.location.replace(loginUrl);
    return;
  }

  try {
    const result = await verifyProfessional(user);
    if (!result) {
      await signOut(auth);
      window.location.replace(loginUrl + "?access=restricted");
      return;
    }

    const name = result.account.fullName ||
      result.professional.fullName ||
      user.displayName ||
      "there";
    const greetingName = document.getElementById("professional-greeting-name");
    if (greetingName) greetingName.textContent = name.trim().split(/\\s+/).map(
      part => part.charAt(0).toUpperCase() + part.slice(1)
    ).join(" ");

    revealProtectedPage();
  } catch (error) {
    console.error("Professional access verification failed:", error);
    try { await signOut(auth); } catch {}
    window.location.replace(loginUrl + "?access=error");
  }
}

// Hide the page before it can be restored from the browser's back/forward cache.
window.addEventListener("pagehide", hideProtectedPage);

// A page restored from browser history must be re-verified before becoming visible.
window.addEventListener("pageshow", (event) => {
  if (!event.persisted) return;
  hideProtectedPage();
  verifyAndReveal(auth.currentUser);
});

onAuthStateChanged(auth, (user) => {
  verifyAndReveal(user);
});

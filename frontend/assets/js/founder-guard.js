import {
  onAuthStateChanged,
  signOut
} from "firebase/auth";
import {
  doc,
  getDoc
} from "firebase/firestore";
import {
  auth,
  db
} from "./firebase.js";

const loginUrl = "./founder-login.html";
const founderDisplayName = "Hakeem Popoola";
let verificationInProgress = false;

function hideDashboard() {
  document.documentElement.classList.add("auth-pending");
}

function showDashboard() {
  document.documentElement.classList.remove("auth-pending");
}

function redirectToLogin() {
  window.location.replace(loginUrl);
}

async function setFounderGreeting(user) {
  let name = user.displayName ?.trim();

  if (!name) {
    try {
      const profileSnapshot = await getDoc(doc(db, "users", user.uid));
      if (profileSnapshot.exists()) {
        const profile = profileSnapshot.data();
        name = profile.fullName || profile.displayName || profile.name || "";
      }
    } catch (error) {
      console.warn("Could not load Founder profile name:", error);
    }
  }

  name = String(name || founderDisplayName)
    .trim()
    .split(/\\s+/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");

  const greeting = document.getElementById("founder-greeting-name");
  if (greeting) greeting.textContent = name;
}

function showVerificationError() {
  showDashboard();
  document.body.innerHTML = `
    <main class="section">
      <div class="container">
        <div class="card">
          <h1>Unable to verify access</h1>
          <p role="alert">We couldn't verify your Founder permissions. Please check your connection and sign in again.</p>
          <a class="btn btn-primary" href="${loginUrl}">Return to Founder login</a>
        </div>
      </div>
    </main>`;
}

async function verifyFounder(user) {
  if (!user) {
    redirectToLogin();
    return;
  }

  if (verificationInProgress) return;
  verificationInProgress = true;

  try {
    const token = await user.getIdTokenResult();
    if (token.claims.role !== "founder_admin") {
      await signOut(auth);
      redirectToLogin();
      return;
    }

    await setFounderGreeting(user);
    showDashboard();
  } catch (error) {
    console.error("Founder access verification failed:", error);
    showVerificationError();
  } finally {
    verificationInProgress = false;
  }
}

onAuthStateChanged(auth, (user) => {
  verifyFounder(user);
}, (error) => {
  console.error("Founder session check failed:", error);
  redirectToLogin();
});

window.addEventListener("pagehide", hideDashboard);

window.addEventListener("pageshow", async (event) => {
  if (!event.persisted) return;

  hideDashboard();

  const user = await new Promise((resolve) => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      unsubscribe();
      resolve(currentUser);
    }, () => resolve(null));
  });

  await verifyFounder(user);
});

document.addEventListener("click", async (event) => {
  const button = event.target.closest("#founder-sign-out, #founder-sign-out-mobile");
  if (!button || button.disabled) return;

  button.disabled = true;
  button.textContent = "Signing out…";
  hideDashboard();

  try {
    await signOut(auth);
    redirectToLogin();
  } catch (error) {
    console.error("Founder sign-out failed:", error);
    button.disabled = false;
    button.textContent = "Log out";
    showDashboard();
  }
});
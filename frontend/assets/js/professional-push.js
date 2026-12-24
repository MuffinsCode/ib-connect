import { getMessaging, getToken, isSupported, onMessage } from "firebase/messaging";
import { onAuthStateChanged } from "firebase/auth";
import { app, auth } from "./firebase.js";

(() => {
  const toggle = document.getElementById("pref-push");
  const status = document.getElementById("browser-push-status");
  if (!toggle || !status) return;

  let user = null;
  let messaging = null;
  let currentToken = "";
  let updating = false;

  const preferenceKey = uid => "ibconnect_browser_push_enabled_" + uid;

  const show = (text, error = false) => {
    status.textContent = error ? text : "";
    status.hidden = !error;
    status.classList.toggle("is-error", error);
    status.classList.toggle("is-success", false);
  };

  async function registerToken(token) {
    const idToken = await user.getIdToken();
    const response = await fetch("/api/professional-push-subscription", {
      method: "POST",
      headers: { Authorization: "Bearer " + idToken, "Content-Type": "application/json" },
      body: JSON.stringify({ token, platform: /iPhone|iPad|iPod/i.test(navigator.userAgent) ? "ios-web" : "web" })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Could not save your push subscription.");
  }

  async function getBrowserToken() {
    if (!(await isSupported())) throw new Error("This browser does not support Firebase web push.");
    const registration = await navigator.serviceWorker.register("/firebase-messaging-sw.js");
    messaging = getMessaging(app);
    return getToken(messaging, {
      vapidKey: import.meta.env.VITE_FIREBASE_VAPID_KEY,
      serviceWorkerRegistration: registration
    });
  }

  async function enablePush() {
    if (!user) throw new Error("Please sign in again.");
    if (!("Notification" in window) || !("serviceWorker" in navigator)) {
      throw new Error("This browser does not support web push notifications.");
    }
    if (/iPhone|iPad|iPod/i.test(navigator.userAgent) && !window.matchMedia("(display-mode: standalone)").matches && !navigator.standalone) {
      throw new Error("On iPhone or iPad, add IB Connect to your Home Screen and open it there before enabling push notifications.");
    }

    const permission = await Notification.requestPermission();
    if (permission !== "granted") throw new Error("Notification permission was not granted. Allow notifications in your browser settings.");
    const token = await getBrowserToken();
    if (!token) throw new Error("Firebase could not create a browser push token. Please try again.");
    await registerToken(token);
    currentToken = token;
    localStorage.setItem(preferenceKey(user.uid), "1");
    show("Browser push notifications are enabled on this device.");
  }

  async function disablePush() {
    if (!user) throw new Error("Please sign in again.");
    if (currentToken) {
      const idToken = await user.getIdToken();
      const response = await fetch("/api/professional-push-subscription", {
        method: "DELETE",
        headers: { Authorization: "Bearer " + idToken, "Content-Type": "application/json" },
        body: JSON.stringify({ token: currentToken })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Could not remove this device's push subscription.");
    }
    currentToken = "";
    localStorage.setItem(preferenceKey(user.uid), "0");
    show("Browser push notifications are disabled on this device.");
  }

  toggle.addEventListener("change", async () => {
    if (updating) return;
    updating = true;
    toggle.disabled = true;
    try {
      if (toggle.checked) {
        show("Enabling browser notifications…");
        await enablePush();
      } else {
        show("Disabling browser notifications…");
        await disablePush();
      }
    } catch (error) {
      console.error("Could not update browser push:", error);
      toggle.checked = !toggle.checked;
      show(error.message || "Could not update browser notifications.", true);
    } finally {
      toggle.disabled = false;
      updating = false;
    }
  });

  onAuthStateChanged(auth, async activeUser => {
    user = activeUser;
    currentToken = "";
    toggle.checked = false;
    toggle.disabled = !user;

    if (!user) {
      show("Sign in with an approved professional account to manage browser push.");
      return;
    }
    if (!("Notification" in window) || !("serviceWorker" in navigator)) {
      show("This browser does not support web push notifications.", true);
      toggle.disabled = true;
      return;
    }

    let savedPreference = null;
    try { savedPreference = localStorage.getItem(preferenceKey(user.uid)); } catch {}

    if (Notification.permission === "denied") {
      show("Notifications are blocked in this browser. Allow them in browser settings to enable push.", true);
      return;
    }
    if (savedPreference === "0") {
      show("Browser push notifications are disabled on this device.");
      return;
    }
    if (Notification.permission === "granted") {
      try {
        currentToken = await getBrowserToken();
        if (currentToken) {
          await registerToken(currentToken);
          toggle.checked = true;
          localStorage.setItem(preferenceKey(user.uid), "1");
          show("Browser push notifications are enabled on this device.");
          return;
        }
      } catch (error) {
        console.warn("Could not restore this browser push subscription:", error);
      }
    }
    show("Turn on the toggle to receive new service request alerts on this device.");
  });

  if ("serviceWorker" in navigator) {
    isSupported().then(supported => {
      if (!supported) return;
      messaging = getMessaging(app);
      onMessage(messaging, payload => {
        const title = payload.notification?.title || "IB Connect";
        const body = payload.notification?.body || "You have a new service request.";
        show(title + " — " + body);
      });
    }).catch(error => console.warn("Foreground push listener unavailable:", error));
  }
})();

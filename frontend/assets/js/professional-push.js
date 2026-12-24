import { getMessaging, getToken, isSupported, onMessage } from "firebase/messaging";
import { onAuthStateChanged } from "firebase/auth";
import { app, auth } from "./firebase.js";

(() => {
  const enableButton = document.getElementById("enable-browser-push");
  const disableButton = document.getElementById("disable-browser-push");
  const status = document.getElementById("browser-push-status");
  if (!enableButton || !status) return;

  let user = null;
  let messaging = null;
  let currentToken = "";

  const show = (text, error = false) => {
    status.textContent = text;
    status.classList.toggle("is-error", error);
    status.classList.toggle("is-success", !error);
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
    show("Browser push notifications are enabled on this device.");
    enableButton.hidden = true;
    if (disableButton) disableButton.hidden = false;
  }

  enableButton.addEventListener("click", async () => {
    enableButton.disabled = true;
    show("Enabling browser notifications…");
    try {
      await enablePush();
    } catch (error) {
      console.error("Could not enable browser push:", error);
      show(error.message || "Could not enable browser notifications.", true);
    } finally {
      enableButton.disabled = false;
    }
  });

  disableButton?.addEventListener("click", async () => {
    disableButton.disabled = true;
    try {
      if (!user || !currentToken) throw new Error("No active push subscription was found on this device.");
      const idToken = await user.getIdToken();
      const response = await fetch("/api/professional-push-subscription", {
        method: "DELETE",
        headers: { Authorization: "Bearer " + idToken, "Content-Type": "application/json" },
        body: JSON.stringify({ token: currentToken })
      });
      if (!response.ok) throw new Error("Could not remove this device's push subscription.");
      show("Browser push notifications have been disabled for this device.");
      currentToken = "";
      disableButton.hidden = true;
      enableButton.hidden = false;
    } catch (error) {
      show(error.message, true);
    } finally {
      disableButton.disabled = false;
    }
  });

  onAuthStateChanged(auth, async activeUser => {
    user = activeUser;
    if (!user) {
      enableButton.disabled = true;
      show("Sign in with an approved professional account to manage browser push.");
      return;
    }
    enableButton.disabled = false;
    if (!("Notification" in window) || !("serviceWorker" in navigator)) {
      show("This browser does not support web push notifications.", true);
      enableButton.disabled = true;
      return;
    }
    if (Notification.permission === "denied") {
      show("Notifications are blocked in this browser. Allow them in browser settings to enable push.", true);
      return;
    }
    if (Notification.permission === "granted") {
      try {
        currentToken = await getBrowserToken();
        if (currentToken) {
          await registerToken(currentToken);
          show("Browser push notifications are enabled on this device.");
          enableButton.hidden = true;
          if (disableButton) disableButton.hidden = false;
          return;
        }
      } catch (error) {
        console.warn("Could not restore this browser push subscription:", error);
      }
    }
    show("Enable browser notifications to receive new service request alerts on this device.");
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

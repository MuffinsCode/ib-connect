importScripts("https://www.gstatic.com/firebasejs/13.4.0/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/13.4.0/firebase-messaging-compat.js");

firebase.initializeApp({
  apiKey: "AIzaSyCQF62FSG1rR1wa4T3_l5uEQ7k4e11VeF8",
  authDomain: "ib-connect-ae936.firebaseapp.com",
  projectId: "ib-connect-ae936",
  storageBucket: "ib-connect-ae936.firebasestorage.app",
  messagingSenderId: "597212008279",
  appId: "1:597212008279:web:c4325d727fc1098cdeb812"
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage(payload => {
  const title = payload.notification?.title || "IB Connect";
  const options = {
    body: payload.notification?.body || "You have a new service request.",
    icon: "/icon-192.png",
    badge: "/icon-32.png",
    data: { url: payload.data?.url || "/pages/professional-requests.html" }
  };
  self.registration.showNotification(title, options);
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "/pages/professional-requests.html", self.location.origin).href;
  event.waitUntil((async () => {
    const clientsList = await clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of clientsList) {
      if (client.url.startsWith(self.location.origin)) {
        await client.navigate(target);
        return client.focus();
      }
    }
    return clients.openWindow(target);
  })());
});

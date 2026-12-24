/* Firebase Cloud Messaging background handler (Raqimo).
   Served at the site root so it can control the whole origin. Uses the compat
   SDK because service workers can't reliably use ES modules. Project hasebha-b398b. */

/* Tapping a notification opens the page it is about. Registered BEFORE Firebase, whose
   own handler only knows full links. An open Raqimo tab is reused and moves without a reload. */
self.addEventListener("notificationclick", (event) => {
  event.stopImmediatePropagation();
  event.notification.close();
  const raw = event.notification.data || {};
  const data = (raw.FCM_MSG && raw.FCM_MSG.data) || raw;
  const url = typeof data.url === "string" && /^\/app(\/|\?|$)/.test(data.url) ? data.url : "/app";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      const open = list.find((c) => new URL(c.url).pathname.startsWith("/app"));
      if (!open) return self.clients.openWindow(url);
      open.postMessage({ type: "raqimo:open", url });
      return open.focus();
    })
  );
});

importScripts("https://www.gstatic.com/firebasejs/12.0.0/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/12.0.0/firebase-messaging-compat.js");

firebase.initializeApp({
  apiKey: "AIzaSyDzFQYk7iU03sOiF0yPXQ_kg0Jv-WM5grU",
  authDomain: "hasebha-b398b.firebaseapp.com",
  projectId: "hasebha-b398b",
  storageBucket: "hasebha-b398b.firebasestorage.app",
  messagingSenderId: "328141579622",
  appId: "1:328141579622:web:551e6c926385ef74c5d4a7",
});

const messaging = firebase.messaging();

/* Firebase shows messages that carry a `notification` by itself. Showing them here
   too put every alert on screen twice, so only data-only messages are drawn. */
messaging.onBackgroundMessage((payload) => {
  if (payload.notification) return;
  const data = payload.data || {};
  return self.registration.showNotification(data.title || "Raqimo", {
    body: data.body || "",
    icon: "/icon-192.png",
    badge: "/favicon-48.png",
    data,
  });
});

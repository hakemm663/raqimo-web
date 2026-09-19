/* Firebase Cloud Messaging background handler (Raqimo).
   Served at the site root so it can control the whole origin. Uses the compat
   SDK because service workers can't reliably use ES modules. Project hasebha-b398b. */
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

messaging.onBackgroundMessage((payload) => {
  const n = payload.notification || {};
  const data = payload.data || {};
  self.registration.showNotification(n.title || data.title || "Raqimo", {
    body: n.body || data.body || "",
    icon: "/raqimo_logo.png",
    badge: "/raqimo_logo.png",
    data,
  });
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if ("focus" in c) return c.focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow(url);
    })
  );
});

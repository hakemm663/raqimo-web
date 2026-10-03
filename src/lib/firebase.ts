import type { Messaging } from "firebase/messaging";

// Firebase project `hasebha-b398b` — the SAME project the backend service account
// sends FCM from (sender id 328141579622). Web config values are public.
export const firebaseConfig = {
  apiKey: "AIzaSyDzFQYk7iU03sOiF0yPXQ_kg0Jv-WM5grU",
  authDomain: "hasebha-b398b.firebaseapp.com",
  projectId: "hasebha-b398b",
  storageBucket: "hasebha-b398b.firebasestorage.app",
  messagingSenderId: "328141579622",
  appId: "1:328141579622:web:551e6c926385ef74c5d4a7",
  measurementId: "G-ZZ6ECQG36K",
};

// Web Push public VAPID key (Cloud Messaging → Web Push certificates). Public by design.
export const VAPID_KEY =
  "BOmTXVF-sOMDQZAK8RyNdlX3DDZfLHfL8P_gLMUEoE_7ZRuoD-tp8jLI9wiGYe1Ix7ABjyHQEHKL9ofEZwX703c";

// The Firebase SDK (~17 KB gzip) is loaded on demand — the first time push is
// actually set up — so it never weighs down the initial app bundle. All three
// public helpers funnel through `getMessagingInstance()`, which imports the SDK
// lazily and memoises the Messaging handle.
let messagingPromise: Promise<Messaging | null> | null = null;
async function getMessagingInstance(): Promise<Messaging | null> {
  if (!messagingPromise) {
    messagingPromise = (async () => {
      try {
        if (typeof window === "undefined") return null;
        const [{ initializeApp, getApps, getApp }, { getMessaging, isSupported }] = await Promise.all([
          import("firebase/app"),
          import("firebase/messaging"),
        ]);
        if (!(await isSupported())) return null;
        const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
        return getMessaging(app);
      } catch {
        return null;
      }
    })();
  }
  return messagingPromise;
}

/**
 * Request notification permission and return this browser's FCM token, or null
 * if unsupported / denied / no service worker. Safe to call repeatedly.
 */
export async function getWebPushToken(): Promise<string | null> {
  const messaging = await getMessagingInstance();
  if (!messaging) return null;
  try {
    if (Notification.permission === "denied") return null;
    if (Notification.permission !== "granted") {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") return null;
    }
    const { getToken } = await import("firebase/messaging");
    const registration = await navigator.serviceWorker
      .register("/firebase-messaging-sw.js")
      .catch(() => undefined);
    const token = await getToken(messaging, {
      vapidKey: VAPID_KEY,
      serviceWorkerRegistration: registration,
    });
    return token || null;
  } catch {
    return null;
  }
}

/** Subscribe to foreground push messages (returns an unsubscribe fn). */
export async function onForegroundMessage(cb: (payload: unknown) => void): Promise<() => void> {
  const messaging = await getMessagingInstance();
  if (!messaging) return () => {};
  const { onMessage } = await import("firebase/messaging");
  return onMessage(messaging, cb);
}

/** Whether the browser can do web push at all. */
export async function webPushSupported(): Promise<boolean> {
  if (typeof window === "undefined" || !("Notification" in window)) return false;
  try {
    const { isSupported } = await import("firebase/messaging");
    return await isSupported();
  } catch {
    return false;
  }
}

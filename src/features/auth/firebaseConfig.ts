import { isAndroidApp } from "../../shared/androidBridge";

export const firebaseOptions = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY?.trim(),
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim(),
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim(),
  appId: import.meta.env.VITE_FIREBASE_APP_ID?.trim(),
};

export const firebaseConfigured = Object.values(firebaseOptions).every(Boolean);
export const firebaseEmailEnabled = import.meta.env.VITE_FIREBASE_EMAIL_PASSWORD !== "false";

function isLoopback(host: string) {
  return ["localhost", "127.0.0.1", "[::1]"].includes(host);
}

export function firebaseAvailable() {
  const host = window.location.hostname;
  return (
    firebaseConfigured &&
    (isAndroidApp() ||
      (host !== "appassets.androidplatform.net" && window.location.protocol === "https:") ||
      (window.location.protocol === "http:" && isLoopback(host)))
  );
}

export function googleUnavailableMessage() {
  return "Google sign-in is unavailable here. Try email or continue as a guest.";
}

export function firestoreEmulatorUrl() {
  const value = import.meta.env.VITE_FIRESTORE_EMULATOR_URL?.trim();
  if (!import.meta.env.DEV || !value || !isLoopback(window.location.hostname)) return undefined;
  const url = new URL(value);
  return url.protocol === "http:" && isLoopback(url.hostname) && url.port
    ? url
    : undefined;
}

export function firebaseEmulatorUrl() {
  const value = import.meta.env.VITE_FIREBASE_AUTH_EMULATOR_URL?.trim();
  if (!import.meta.env.DEV || !value || !isLoopback(window.location.hostname)) return undefined;
  const url = new URL(value);
  return url.protocol === "http:" && isLoopback(url.hostname)
    ? url.origin
    : undefined;
}

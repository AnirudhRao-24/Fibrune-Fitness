const env = import.meta.env;

export const firebaseOptions = {
  apiKey: env.VITE_FIREBASE_API_KEY?.trim(),
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN?.trim(),
  projectId: env.VITE_FIREBASE_PROJECT_ID?.trim(),
  appId: env.VITE_FIREBASE_APP_ID?.trim(),
};

export const firebaseConfigured = Object.values(firebaseOptions).every(Boolean);
export const firebaseEmailEnabled = env.VITE_FIREBASE_EMAIL_PASSWORD === "true";

function isLoopback(host: string) {
  return ["localhost", "127.0.0.1", "[::1]"].includes(host);
}

export function firebaseAvailable() {
  const host = window.location.hostname;
  return (
    firebaseConfigured &&
    host !== "appassets.androidplatform.net" &&
    (window.location.protocol === "https:" ||
      (window.location.protocol === "http:" && isLoopback(host)))
  );
}

export function googleUnavailableMessage() {
  if (
    window.location.protocol === "file:" ||
    window.location.hostname === "appassets.androidplatform.net"
  ) {
    return "Open Fibrune in a web browser over HTTPS or on localhost to sign in with Google.";
  }
  return firebaseConfigured
    ? "Google sign-in requires HTTPS or a localhost development URL."
    : "Connect a Firebase project to enable Google sign-in.";
}

export function firebaseEmulatorUrl() {
  const value = env.VITE_FIREBASE_AUTH_EMULATOR_URL?.trim();
  if (!value || !isLoopback(window.location.hostname)) return undefined;
  const url = new URL(value);
  return url.protocol === "http:" && isLoopback(url.hostname)
    ? url.origin
    : undefined;
}

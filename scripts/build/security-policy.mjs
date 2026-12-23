import { createHash } from "node:crypto";
import { loadEnv } from "vite";

export function applyBrowserPolicy(html, mode) {
  const config = loadEnv(mode, process.cwd(), "VITE_FIREBASE_");
  const authDomain = config.VITE_FIREBASE_AUTH_DOMAIN?.trim();
  const authOrigin = authDomain &&
    /^(?:[a-z0-9-]+\.)+[a-z0-9-]+$/i.test(authDomain)
    ? "https://" + authDomain
    : undefined;
  const hashes = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
    .filter(([, attributes]) => !/\bsrc\s*=/i.test(attributes))
    .map(([, , code]) => "'sha256-" + createHash("sha256").update(code.replace(/\r\n?/g, "\n")).digest("base64") + "'");
  const script = ["'self'", ...(authOrigin ? ["https://apis.google.com"] : []), ...hashes];
  const csp = [
    "default-src 'none'",
    "script-src " + script.join(" "),
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://raw.githubusercontent.com https://lh3.googleusercontent.com https://lh4.googleusercontent.com https://lh5.googleusercontent.com https://lh6.googleusercontent.com",
    "font-src 'self' data:",
    "media-src blob:",
    "connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com " +
      "https://firestore.googleapis.com https://api.github.com" + (authOrigin ? " " + authOrigin : ""),
    "frame-src " + (authOrigin ?? "'none'"),
    "manifest-src 'self'",
    "worker-src 'self'",
    "base-uri 'none'",
    "object-src 'none'",
    "form-action 'none'",
  ].join("; ");
  return html.replace(
    /(<meta charset="utf-8"[^>]*>)/i,
    '$1<meta http-equiv="Content-Security-Policy" content="' + csp + '">' +
      '<meta name="referrer" content="strict-origin-when-cross-origin">',
  );
}

import { androidBridge } from "../../shared/androidBridge";

export function nativeGoogleToken() {
  const bridge = androidBridge();
  if (!bridge)
    return Promise.reject(Error("Update Android System WebView or sign in with email."));

  const requestId = crypto.randomUUID();
  return new Promise<string>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      stop();
      reject(Error("Google sign-in timed out. Try again."));
    }, 120_000);
    function stop() {
      window.clearTimeout(timer);
      bridge?.removeEventListener("message", receive);
    }
    function receive(event: Event) {
      if (!(event instanceof MessageEvent) || typeof event.data !== "string") return;
      let reply: { type?: string; requestId?: string; token?: string; error?: string };
      try {
        reply = JSON.parse(event.data);
      } catch {
        return;
      }
      if (reply?.type !== "fibrune.google" || reply.requestId !== requestId) return;
      stop();
      if (typeof reply.token === "string" && reply.token) resolve(reply.token);
      else if (reply.error === "cancelled") reject(Error("Google sign-in was cancelled."));
      else if (reply.error === "configuration")
        reject(Error("Google sign-in is unavailable here. Try email instead."));
      else
        reject(Error("Google sign-in is unavailable. Check Google Play services or sign in with email."));
    }
    bridge.addEventListener("message", receive);
    try {
      bridge.postMessage(JSON.stringify({ action: "google", requestId }));
    } catch (error) {
      stop();
      reject(error);
    }
  });
}

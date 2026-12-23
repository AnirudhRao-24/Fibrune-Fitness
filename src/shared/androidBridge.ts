type AndroidBridge = {
  onmessage: ((event: { data: unknown }) => void) | null;
  postMessage(message: string): void;
};

export function isAndroidApp() {
  return window.location.origin === "https://appassets.androidplatform.net";
}

export function androidBridge() {
  if (!isAndroidApp() || window.top !== window.self) return undefined;
  const bridge = (window as Window & { FibruneAndroid?: AndroidBridge }).FibruneAndroid;
  return typeof bridge?.postMessage === "function" ? bridge : undefined;
}

export function sendAndroid(message: Record<string, unknown>) {
  const bridge = androidBridge();
  if (!bridge) return false;
  try { bridge.postMessage(JSON.stringify(message)); }
  catch { return false; }
  return true;
}

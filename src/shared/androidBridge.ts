type AndroidBridge = Pick<EventTarget, "addEventListener" | "removeEventListener"> & {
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

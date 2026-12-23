import { useEffect, useRef, useState } from "react";
import { version } from "../../../package.json";
import { latestReleaseApi, newerTag, parseRelease, releaseLink, type AppRelease } from "../../domain/releases";
import { isAndroidApp } from "../../shared/androidBridge";

const interval = 30 * 60_000;
const checkKey = "fibrune.release-check." + version;
const laterKey = "fibrune.release-later";

function useLatestRelease() {
  const [latest, setLatest] = useState<AppRelease | null>(null);
  useEffect(() => {
    let paused = false, attempted = 0;
    let request: AbortController | undefined;
    async function check() {
      if (document.hidden || !navigator.onLine || request || Date.now() - attempted < interval) return;
      attempted = Date.now();
      try {
        const cached = JSON.parse(localStorage.getItem(checkKey) || "null");
        if (cached && Number.isFinite(cached.at) && cached.at <= attempted && attempted - cached.at < interval) {
          if (typeof cached.release?.tag === "string" && newerTag(cached.release.tag, version))
            setLatest({ tag: cached.release.tag, android: cached.release.android === true });
          return;
        }
      } catch {}

      const controller = new AbortController();
      request = controller;
      const timeout = window.setTimeout(() => controller.abort(), 8_000);
      try {
        const response = await fetch(latestReleaseApi, { signal: controller.signal, cache: "no-store" });
        if (!response.ok) return;
        const release = parseRelease(await response.json(), version);
        if (paused) return;
        setLatest(release);
        try { localStorage.setItem(checkKey, JSON.stringify({ at: attempted, release })); } catch {}
      } catch {
        // A network failure should never interrupt training or sign-in.
      } finally {
        window.clearTimeout(timeout);
        request = undefined;
      }
    }
    void check();
    const timer = window.setInterval(check, interval);
    document.addEventListener("visibilitychange", check);
    window.addEventListener("online", check);
    return () => {
      paused = true;
      request?.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("online", check);
    };
  }, []);
  return latest;
}

function useWebUpdate() {
  const [waiting, setWaiting] = useState<ServiceWorker>();
  useEffect(() => {
    if (isAndroidApp() || !("serviceWorker" in navigator) || location.protocol === "file:") return;
    const workers = navigator.serviceWorker;
    let active = true;
    let registration: ServiceWorkerRegistration | undefined;
    let installing: ServiceWorker | null;
    const installed = () => {
      if (active && workers.controller && registration?.waiting) setWaiting(registration.waiting);
    };
    const found = () => {
      installing?.removeEventListener("statechange", installed);
      installing = registration?.installing ?? null;
      installing?.addEventListener("statechange", installed);
      installed();
    };
    void workers.ready.then((ready) => {
      if (!active) return;
      registration = ready;
      ready.addEventListener("updatefound", found);
      found();
    }).catch(() => {});
    const check = () => {
      if (!document.hidden && navigator.onLine) void registration?.update().catch(() => {});
    };
    const timer = window.setInterval(check, interval);
    document.addEventListener("visibilitychange", check);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
      registration?.removeEventListener("updatefound", found);
      installing?.removeEventListener("statechange", installed);
    };
  }, []);
  return waiting;
}

export function ReleaseUpdate({ enabled = true }: { enabled?: boolean }) {
  const latest = useLatestRelease();
  const worker = useWebUpdate();
  const [dismissed, dismiss] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [message, setMessage] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const webUpdate = !!worker;
  const updateId = webUpdate ? "web" : latest?.tag;
  let snoozed = false;
  if (!webUpdate && updateId) {
    try {
      const later = JSON.parse(localStorage.getItem(laterKey) || "null");
      snoozed = later?.tag === updateId && later.until > Date.now();
    } catch {}
  }
  const show = !!updateId && enabled && dismissed !== updateId && !snoozed;
  useEffect(() => {
    if (!show || !dialog.current) return;
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, [show]);

  function later() {
    if (!updateId) return;
    dismiss(updateId);
    if (!webUpdate) {
      try { localStorage.setItem(laterKey, JSON.stringify({ tag: updateId, until: Date.now() + 6 * 60 * 60_000 })); }
      catch {}
    }
  }

  function installWebUpdate() {
    if (!worker) return;
    if (worker.state === "activated") {
      location.reload();
      return;
    }
    setRefreshing(true);
    setMessage("");
    const service = navigator.serviceWorker;
    const reload = () => {
      window.clearTimeout(timeout);
      location.reload();
    };
    const timeout = window.setTimeout(() => {
      service.removeEventListener("controllerchange", reload);
      setRefreshing(false);
      setMessage("The update couldn’t finish. Reopen Fibrune to try again.");
    }, 8_000);
    service.addEventListener("controllerchange", reload, { once: true });
    worker.postMessage({ type: "FIBRUNE_APPLY_UPDATE" });
  }

  if (!show) return null;
  const android = isAndroidApp();
  return (
    <dialog className="shade studioOverlay releaseOverlay" ref={dialog} aria-labelledby="release-title"
      onCancel={(event) => { event.preventDefault(); if (!refreshing) later(); }}>
      <article className="dialog studioSheet">
        <h2 id="release-title">Fibrune update available</h2>
        <p>{webUpdate ? "The new version is ready. Update to reload Fibrune."
          : android && latest?.android
            ? `Version ${latest.tag} is ready to download. Open the downloaded update to install it.`
            : `Version ${latest?.tag} has been published. View what changed on GitHub.`}</p>
        {message && <p role="status">{message}</p>}
        <div className="row">
          <button type="button" autoFocus disabled={refreshing} onClick={later}>Later</button>
          {webUpdate ? (
            <button type="button" className="primary" disabled={refreshing} onClick={installWebUpdate}>
              {refreshing ? "Updating…" : "Update app"}
            </button>
          ) : latest && (
            <a className="releaseDownload" href={releaseLink(latest, android)} onClick={() => window.setTimeout(later, 0)}>
              {android && latest.android ? "Download update" : "View release"}
            </a>
          )}
        </div>
      </article>
    </dialog>
  );
}

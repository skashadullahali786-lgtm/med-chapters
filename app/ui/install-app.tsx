"use client";

import { useEffect, useState } from "react";
import { Download } from "lucide-react";

type InstallEvent = Event & { prompt: () => Promise<void> };

/** "Install app" for Android/desktop Chrome, and an Add-to-Home-Screen hint on iPhone. */
export default function InstallApp() {
  const [install, setInstall] = useState<InstallEvent | null>(null);
  const [ios, setIos] = useState(false);
  const [hint, setHint] = useState(false);

  useEffect(() => {
    if (import.meta.env.DEV) return;
    navigator.serviceWorker?.register("/sw.js").catch(() => undefined);
    const standalone =
      matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone;
    if (standalone) return;
    const ready = (event: Event) => {
      event.preventDefault();
      setInstall(event as InstallEvent);
    };
    window.addEventListener("beforeinstallprompt", ready);
    // iPhone Safari has no install prompt; show instructions instead.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setIos(/iphone|ipad|ipod/i.test(navigator.userAgent));
    return () => window.removeEventListener("beforeinstallprompt", ready);
  }, []);

  if (!install && !ios) return null;
  return (
    <div className="install-app">
      <button
        className="text-button"
        onClick={() => {
          if (install) void install.prompt().then(() => setInstall(null));
          else setHint(!hint);
        }}
      >
        <Download size={14} aria-hidden="true" /> Install the app
      </button>
      {hint && <span className="muted"> In Safari, tap Share, then “Add to Home Screen”.</span>}
    </div>
  );
}

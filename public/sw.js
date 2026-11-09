// Minimal service worker so the site can be installed as an app.
// It caches nothing: every request goes to the network, so readers always see current notes.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
self.addEventListener("fetch", () => {});

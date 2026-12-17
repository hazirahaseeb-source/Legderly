const CACHE_NAME = "ledgerly-shell-v4";
const APP_SHELL = ["/", "/manifest.webmanifest", "/icons/ledgerly-icon.svg"];
self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)));
  self.skipWaiting();
});
self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))));
  self.clients.claim();
});
self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (request.mode === "navigate") {
    event.respondWith(fetch(request).then((response) => {
      if (response.ok) caches.open(CACHE_NAME).then((cache) => cache.put("/", response.clone()));
      return response;
    }).catch(() => caches.match("/")));
  }
});

self.addEventListener("push", (event) => {
  let payload = {};
  try { payload = event.data ? event.data.json() : {}; }
  catch { payload = { title: "Ledgerly", body: event.data ? event.data.text() : "You have a new reminder." }; }
  const title = payload.title || "Ledgerly";
  const options = {
    body: payload.body || "You have a new business reminder.",
    icon: "/icons/ledgerly-icon.svg",
    badge: "/icons/ledgerly-icon.svg",
    tag: payload.tag || payload.notificationId || "ledgerly-reminder",
    renotify: false,
    data: { url: payload.url || "/", notificationId: payload.notificationId || null }
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "/", self.location.origin).href;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of windows) {
      if (client.url.startsWith(self.location.origin) && "focus" in client) {
        await client.focus();
        client.postMessage({ type: "LEDGERLY_NOTIFICATION_OPEN", notificationId: event.notification.data?.notificationId || null });
        return;
      }
    }
    if (self.clients.openWindow) await self.clients.openWindow(target);
  })());
});

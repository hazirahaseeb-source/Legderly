const CACHE_NAME = "ledgerly-shell-v7";
const APP_SHELL = [
  "/",
  "/manifest.webmanifest",
  "/styles.css",
  "/app.js",
  "/supabase-config.js",
  "/icons/ledgerly-icon.svg"
];

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(APP_SHELL);
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(
      keys
        .filter((key) => key.startsWith("ledgerly-shell-") && key !== CACHE_NAME)
        .map((key) => caches.delete(key))
    );
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);

  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then(async (response) => {
          if (response.ok) {
            const cache = await caches.open(CACHE_NAME);
            await cache.put("/", response.clone());
          }
          return response;
        })
        .catch(async () => {
          const cachedPage = await caches.match("/");
          return cachedPage || new Response(
            "Ledgerly is offline and this device has not cached the app yet. Connect to the internet once, then reopen Ledgerly.",
            { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } }
          );
        })
    );
    return;
  }

  const isAppAsset = APP_SHELL.some((path) => url.pathname === path);
  if (!isAppAsset) return;

  // Network-first keeps deployments fresh; the last good response remains
  // available when the device is offline or the origin cannot be reached.
  event.respondWith(
    fetch(request)
      .then(async (response) => {
        if (response.ok) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(request, response.clone());
        }
        return response;
      })
      .catch(async () => {
        const cached = await caches.match(request, { ignoreSearch: true });
        return cached || new Response("This Ledgerly resource is not available offline.", {
          status: 503,
          headers: { "Content-Type": "text/plain; charset=utf-8" }
        });
      })
  );
});

self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = {
      title: "Ledgerly",
      body: event.data ? event.data.text() : "You have a new reminder."
    };
  }
  const title = payload.title || "Ledgerly";
  const options = {
    body: payload.body || "You have a new business reminder.",
    icon: "/icons/ledgerly-icon.svg",
    badge: "/icons/ledgerly-icon.svg",
    tag: payload.tag || payload.notificationId || "ledgerly-reminder",
    renotify: false,
    data: {
      url: payload.url || "/",
      notificationId: payload.notificationId || null
    }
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
        client.postMessage({
          type: "LEDGERLY_NOTIFICATION_OPEN",
          notificationId: event.notification.data?.notificationId || null
        });
        return;
      }
    }
    if (self.clients.openWindow) await self.clients.openWindow(target);
  })());
});

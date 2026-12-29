// Caches the app shell so the app opens without a connection. Data still comes
// from Convex and needs to be online.
const CACHE = "reiseplaner-v1";

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.add("/")));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== location.origin) return;

  const store = async (key, response) => {
    if (response.ok) {
      const cache = await caches.open(CACHE);
      await cache.put(key, response.clone());
    }
    return response;
  };

  if (request.mode === "navigate") {
    // Network first, so that new versions arrive right away.
    event.respondWith(
      fetch(request)
        .then((response) => store("/", response))
        .catch(() => caches.match("/")),
    );
  } else if (url.pathname.startsWith("/assets/")) {
    // Built assets have hashed names and never change.
    event.respondWith(
      caches
        .match(request)
        .then(
          (hit) => hit ?? fetch(request).then((res) => store(request, res)),
        ),
    );
  }
});

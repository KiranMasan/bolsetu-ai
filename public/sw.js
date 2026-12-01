
const CACHE = "bolsetu-shell-v2";
const ASSETS = ["/", "/manifest.webmanifest"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(ASSETS))
      .catch((error) => console.error("Cache installation failed:", error))
  );

  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key.startsWith("bolsetu-shell-") && key !== CACHE)
          .map((key) => caches.delete(key))
      )
    )
  );

  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const request = event.request;

  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // Never intercept browser extensions or external websites.
  if (url.origin !== self.location.origin) return;

  // Leave Next.js internals, development assets and HMR untouched.
  if (url.pathname.startsWith("/_next/")) return;

  const isNavigation = request.mode === "navigate";
  const isManifest = url.pathname === "/manifest.webmanifest";

  // Only handle app navigation and the manifest.
  if (!isNavigation && !isManifest) return;

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);

      if (isManifest) {
        const cached = await cache.match(request);
        if (cached) return cached;
      }

      try {
        const response = await fetch(request);

        if (response.ok && response.type === "basic") {
          await cache.put(request, response.clone());
        }

        return response;
      } catch (error) {
        const cached = await cache.match(request);

        if (cached) return cached;

        if (isNavigation) {
          const shell = await cache.match("/");
          if (shell) return shell;
        }

        throw error;
      }
    })()
  );
});

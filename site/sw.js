// Cache-first for the static shell; the remote page itself talks to the team server
// over the network and must never be served stale when online.
const CACHE = "remote-shell-v1"
const SHELL = ["/emblem.svg", "/remote.webmanifest"]

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()))
})

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url)
  if (event.request.method !== "GET" || url.pathname === "/remote.html") return
  if (!SHELL.includes(url.pathname)) return
  event.respondWith(
    caches.match(url.pathname).then(
      (hit) =>
        hit ??
        fetch(event.request).then((response) => {
          const copy = response.clone()
          caches.open(CACHE).then((cache) => cache.put(url.pathname, copy))
          return response
        }),
    ),
  )
})

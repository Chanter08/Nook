// The production build injects the exact hashed assets for this app shell.
const shell = self.__NOOK_SHELL;
const cacheName = shell ? "nook-shell-" + shell.version : null;
self.addEventListener("install", event => {
 if (!shell) return;
 event.waitUntil((async () => {
   const cache = await caches.open(cacheName);
   await cache.addAll(shell.assets.map(url => new Request(url, { cache: "reload" })));
   await self.skipWaiting();
 })());
});
self.addEventListener("activate", event => {
 if (!shell) return;
 event.waitUntil((async () => {
   for (const key of await caches.keys()) {
     if (key.startsWith("nook-shell-") && key !== cacheName) await caches.delete(key);
   }
   await self.clients.claim();
 })());
});
self.addEventListener("fetch", event => {
 if (!shell || event.request.method !== "GET") return;
 const url = new URL(event.request.url);
 if (url.origin !== self.location.origin || url.pathname.startsWith("/api/") ||
     url.pathname === "/api" || url.pathname.startsWith("/images/") || url.pathname === "/health") return;
 if (event.request.mode === "navigate") {
   event.respondWith((async () => {
     const cache = await caches.open(cacheName);
     // Online navigation must use the currently deployed HTML, not a stale
     // shell. Keep this worker's original cached HTML/assets together for
     // offline use; do not overwrite them with a newer build's HTML.
     try {
       // Away from home the server often does not answer at all, which can take
       // minutes to fail. Open the saved app after a few seconds instead.
       const response = await Promise.race([fetch(event.request, { cache: "no-cache" }),
         new Promise((_, reject) => setTimeout(() => reject(new Error("Nook did not answer in time.")), 5000))]);
       if (response.status < 500) return response;
       return await cache.match("/index.html") || response;
     } catch (error) {
       const fallback = await cache.match("/index.html");
       if (fallback) return fallback;
       throw error;
     }
   })());
 } else if (shell.assets.includes(url.pathname) && !url.search) {
   event.respondWith((async () => {
     const cache = await caches.open(cacheName);
     return await cache.match(event.request) || fetch(event.request);
   })());
 }
});

self.addEventListener("push", event => {
 if (!event.data) return;
 let msg; try { msg = event.data.json(); } catch { return; }
 const title = typeof msg.title === "string" ? msg.title : "Nook";
 const body = typeof msg.body === "string" ? msg.body : "";
 const path = typeof msg.url === "string" && /^\/(?!\/)/.test(msg.url) ? msg.url : "/";
 event.waitUntil(self.registration.showNotification(title, { body, icon: "/nook-icon.svg", tag: "nook-" + title + body, data: { path } }));
});
self.addEventListener("notificationclick", event => {
 event.notification.close();
 const target = new URL(event.notification.data?.path || "/", self.location.origin).href;
 event.waitUntil((async () => {
   const tabs = await clients.matchAll({ type: "window", includeUncontrolled: true });
   const tab = tabs.find(t => new URL(t.url).origin === self.location.origin);
   if (tab) { await tab.navigate(target); await tab.focus(); }
   else await clients.openWindow(target);
 })());
});

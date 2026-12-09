// me – Offline-Cache für die App-Dateien.
const CACHE = "me-v44";
const SHELL = ["./", "index.html", "styles.css", "app.js", "leuchtturm.jpg", "leuchtturm-ohne-raben.jpg", "leuchtturm-klar.jpg", "rabe-1.png", "rabe-2.png", "manifest.webmanifest",
  "client.html", "client.css", "client.js", "shared.js", "sorgenfresser.js", "tag.js", "tag.css", "termine.js", "legal.js", "datenschutz.html", "loewe-traurig.jpg", "loewe-stark.jpg", "loewe-mitte.jpg", "loewe-maehne.png",
  "icons/icon-192.png", "icons/apple-touch-icon.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("me-") && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: "no-cache" }).then(r => {
    const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match("index.html"))));
});

// Rücken-Erinnerungen
self.addEventListener("push", e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) { d = { body: e.data && e.data.text() }; }
  // Motto lokal dazulesen (liegt nur auf dem Gerät)
  e.waitUntil(caches.open("medata").then(c => c.match("motto")).then(r => r ? r.json() : {}).catch(() => ({})).then(m => {
    const body = (m && m.text ? "„" + m.text + "“\n" : "") + (d.body || "");
    return self.registration.showNotification(d.title || "me", {
      body, tag: d.tag || "me", renotify: true, icon: "icons/icon-192.png", badge: "icons/icon-192.png"
    });
  }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then(list => {
    for (const c of list) if ("focus" in c) return c.focus();
    return clients.openWindow(self.registration.scope);
  }));
});

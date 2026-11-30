const CACHE = "almarwa-app-v4";
const CORE = ["./", "./index.html", "./manifest.json", "./icons/icon-192.png", "./icons/icon-512.png"];
const OPTIONAL = ["./quran.json", "./fonts.css"]; // made by build-offline.py
self.addEventListener("install", (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await c.addAll(CORE);
    let list = OPTIONAL.slice();
    try { const r = await fetch("./precache.json"); if (r.ok) list = list.concat(await r.json()); } catch (x) {}
    await Promise.all(Array.from(new Set(list)).map((u) => c.add(u).catch(() => {})));
    await self.skipWaiting();
  })());
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith("almarwa-app-") && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || u.hostname === "api.alquran.cloud") return;
  if (r.mode === "navigate") {
    e.respondWith(fetch(r).then((res) => { const c = res.clone(); caches.open(CACHE).then((x) => x.put("./index.html", c)); return res; }).catch(() => caches.match("./index.html")));
    return;
  }
  e.respondWith(caches.match(r).then((hit) => hit || fetch(r).then((res) => {
    if (res && res.status === 200) { const c = res.clone(); caches.open(CACHE).then((x) => x.put(r, c)); }
    return res;
  })));
});

/* ---- prayer reminders while the app is closed (best effort, offline) ---- */
async function checkSchedule() {
  const c = await caches.open("almarwa-sched"), r = await c.match("sched.json");
  if (!r) return;
  let j; try { j = await r.json(); } catch (x) { return; }
  if (!j || j.on !== true || !Array.isArray(j.events)) return;
  const dr = await c.match("done.json"); let done = [];
  try { done = dr ? await dr.json() : []; } catch (x) { done = []; }
  if (!Array.isArray(done)) done = [];
  const now = Date.now();
  for (const e of j.events) {
    if (!e || typeof e.id !== "string" || typeof e.t !== "string" || typeof e.b !== "string") continue;
    if (Number(e.notifyAt) <= now && now < Number(e.at) + 6e5 && !done.includes(e.id)) {
      done.push(e.id);
      const o = { body: e.b, tag: e.id, icon: "icons/icon-192.png", badge: "icons/icon-192.png", dir: "rtl", lang: "ar", silent: j.snd === false, data: { tab: "home" } };
      if (j.vib !== false) o.vibrate = [220, 110, 220, 110, 320];
      await self.registration.showNotification(e.t, o);
    }
  }
  await c.put("done.json", new Response(JSON.stringify(done.slice(-80)), { headers: { "Content-Type": "application/json" } }));
}
self.addEventListener("periodicsync", (e) => { if (e.tag === "prayer-check") e.waitUntil(checkSchedule()); });
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((l) => (l.length ? l[0].focus() : self.clients.openWindow("./#home"))));
});

/* Service worker da Revisão SP Águas: guarda o app e o banco para uso offline.
   index.html e bank.bin: busca na rede (até 4 s) e cai no guardado se estiver sem internet.
   Demais arquivos: guardado primeiro. Versão nova recarrega as telas abertas. */
const CACHE = "revisao-spaguas-11-ee94461b23";
const FILES = ["./", "index.html", "bank.bin", "manifest.webmanifest", "icon-192.png", "icon-512.png", "fonts/poppins-latin-400-normal.woff2", "fonts/poppins-latin-500-normal.woff2", "fonts/poppins-latin-600-normal.woff2", "fonts/poppins-latin-700-normal.woff2"];
const FRESH = ["index.html", "bank.bin"];

self.addEventListener("install", (ev) => {
  ev.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: "reload" }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (ev) => {
  ev.waitUntil((async () => {
    const ks = await caches.keys();
    const old = ks.filter((k) => k.startsWith("revisao-spaguas-") && k !== CACHE);
    await Promise.all(old.map((k) => caches.delete(k)));
    await self.clients.claim();
    if (old.length) {
      const wins = await self.clients.matchAll({ type: "window" });
      for (const w of wins) { try { await w.navigate(w.url); } catch (e) { /* nada */ } }
    }
  })());
});

function timeout(ms) { return new Promise((_, no) => setTimeout(() => no(new Error("tempo")), ms)); }

self.addEventListener("fetch", (ev) => {
  const req = ev.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  const name = req.mode === "navigate" ? "index.html" : url.pathname.split("/").pop() || "index.html";
  ev.respondWith((async () => {
    const c = await caches.open(CACHE);
    if (FRESH.includes(name)) {
      try {
        const r = await Promise.race([fetch(name, { cache: "no-store" }), timeout(4000)]);
        if (r && r.ok) { c.put(name, r.clone()); return r; }
      } catch (e) { /* sem internet: usa o guardado */ }
      return (await c.match(name)) || fetch(req);
    }
    return (await c.match(req, { ignoreSearch: true })) || fetch(req);
  })());
});

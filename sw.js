// Service worker: ilova qobiğini (HTML, CSS, JS, ikonkalar) saqlaydi, internet yöq bölsa ham oçiladi.
// Ma'lumot (reja) bu yerda saqlanmaydi — u app.js'dagi localStorage keşida.
const CACHE = 'solih-shell-v115';
const SHELL = ['./', 'index.html', 'style.css', 'app.js', 'suhbat.js', 'suhbat.css', 'face.js', 'ilova.js', 'ilova.css', 'bolim.js', 'bolim.css', 'now.js', 'ios.css', 'goya.js', 'goya.css', 'fin.js', 'fin.css', 'fin3.js', 'fin3.css', 'goya4.js', 'goya4.css', 'shell.js', 'shell.css', 'sport.js', 'sport.css', 'study.js', 'study.css', 'health.js', 'health.css', 'goals.js', 'goals.css', 'sales.js', 'sales.css', 'news.js', 'news.css', 'daftar.css', 'macv2.css', 'macv2.js', 'reja2.js', 'reja2.css', 'dark.css', 'homelayout.js', 'homelayout.css', 'thumb.js', 'thumb.css', 'diary.js', 'diary.css', 'yanvar2.js', 'yanvar2.css', 'holo.js', 'holo/base.jpg', 'holo/head.jpg', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/apple-touch-icon.png', 'icons/logo.svg'];
// Yuz taniş kutubxonasi (face/, ~8 MB) — alohida keşda: ilova yangilanganda qayta yuklanmaydi. face/ özgarsa, raqamni oşiring.
const FACE_CACHE = 'solih-face-1';

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== FACE_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Avval internetdan (yangi versiya), lekin 3 soniyadan oşsa keşdan oçamiz.
// Internet sörovi fonda davom etadi va keşni yangilaydi. Faqat töğri (res.ok) javob keşga yoziladi.
const NET_TIMEOUT = 3000;

function fromCache(req) {
  return caches.match(req, { ignoreSearch: true }).then((r) => r || (req.mode === 'navigate' ? caches.match('index.html') : undefined));
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.includes('/face/')) {
    e.respondWith(caches.open(FACE_CACHE).then((c) => c.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok) c.put(req, res.clone()).catch(() => {});
      return res;
    }))));
    return;
  }
  // ?v= li fayl (style.css?v=59) özgarmaydi: keşda aynan şu versiya bölsa darhol beramiz
  if (url.searchParams.has('v')) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {}); }
      return res;
    }).catch(() => fromCache(req).then((r) => r || Response.error()))));
    return;
  }
  const net = fetch(req, { cache: 'no-cache' }).then((res) => {
    if (res && res.ok) {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
    }
    return res;
  });
  e.waitUntil(net.catch(() => {}));
  e.respondWith(new Promise((resolve) => {
    let done = false;
    const finish = (r) => { if (!done && r) { done = true; resolve(r); } };
    // Vaqt çegarasi: internet sekin bölsa keşdagini beramiz
    const timer = setTimeout(() => fromCache(req).then(finish), NET_TIMEOUT);
    net.then((res) => {
      clearTimeout(timer);
      // Server xato qaytarsa (404/500), keşda bölsa keşdagini beramiz
      if (res.ok) return finish(res);
      fromCache(req).then((c) => finish(c || res));
    }).catch(() => {
      clearTimeout(timer);
      fromCache(req).then((c) => finish(c || Response.error()));
    });
  }));
});

// Push-bildiriş keldi (Solih eslatmasi) — ekranga çiqaramiz
const ACK_URL = 'https://solih.abdullohabdujabborov08.workers.dev/api?api=1';

self.addEventListener('push', (e) => {
  let d = {};
  try {
    d = e.data ? e.data.json() : {};
  } catch (err) {
    d = { body: e.data ? e.data.text() : '' };
  }
  // Ilova belgisidagi raqam: server push'da badge (bugun qolgan işlar) yuborsa yangilanadi
  const badge = typeof d.badge === 'number' && self.navigator && 'setAppBadge' in self.navigator
    ? (d.badge > 0 ? self.navigator.setAppBadge(d.badge) : self.navigator.clearAppBadge()).catch(() => {}) : null;
  e.waitUntil(Promise.all([
    badge,
    self.registration.showNotification(d.title || 'Solih', {
      body: d.body || '',
      tag: d.tag || undefined,
      renotify: !!d.tag,
      icon: 'icons/icon-192.png',
      badge: 'icons/icon-192.png',
      data: { url: d.url || './' }
    // Yetib boriş belgisi faqat bildiriş haqiqatan körsatilgaç ketadi (ruxsat yöq bölsa — ketmaydi); pid imzolangan, token kerak emas
    }).then(() => d.pid ? fetch(ACK_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'pushAck', id: d.pid, tag: d.tag || '' }) }).catch(() => {}) : null),
    // Ilova oçiq bölsa — eslatma kartasini darhol körsatsin (qisqa signal)
    d.eslatma ? self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      .then((list) => list.forEach((c) => c.postMessage({ type: 'eslatma', id: d.eslatma }))) : null
  ]));
});

// Bildiriş bosilsa — ilovani kerakli ekranda oçamiz
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href;
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if ('focus' in c) {
          if ('navigate' in c) c.navigate(url).catch(() => {});
          return c.focus();
        }
      }
      return self.clients.openWindow(url);
    })
  );
});

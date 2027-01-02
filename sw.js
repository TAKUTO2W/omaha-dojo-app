// 圏外でも開けるように、アプリのファイルを携帯の中に置いておく係。版の番号とファイルの一覧は 公開.js が入れる
const VER = 'c281cbe6f1', FILES = ["./","hands.js","engine.js","coach.js","nlh.js","scenes.js","pro.js","solver.js","review.js","lab.js","which.js","ai.js","sync.js","sound.js","faces.js","online.js","manifest.webmanifest","icon-180.png","icon-192.png","icon-512.png","icon-mask.png"], APP = 'omaha-app-' + VER, FONT = 'omaha-font';
self.addEventListener('install', e => e.waitUntil(caches.open(APP).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('omaha-app-') && x !== APP).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url); if (q.method !== 'GET') return;
  if (u.origin === location.origin) { e.respondWith(caches.open(APP).then(c => c.match(q.mode === 'navigate' ? './' : q, { ignoreSearch: true })).then(r => r || fetch(q))); return; }
  if (/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) e.respondWith(caches.open(FONT).then(c => c.match(q).then(r => r || fetch(q).then(x => { if (x.ok || x.type === 'opaque') c.put(q, x.clone()); return x; }))));
});

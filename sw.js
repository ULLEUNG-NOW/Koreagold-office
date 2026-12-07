/* 한국금거래소 제천점 사무실 · 오프라인 캐시 서비스워커
   앱 설치 배너/설치 요건 충족 + 비행기모드 등에서도 마지막 화면을 연다. */
const CACHE = 'koreagold-jecheon-office-v15';
const ASSETS = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      // cache:'reload' — 브라우저 HTTP 캐시에 남은 옛 index.html을 쓰지 않고 새 파일을 받아 둔다
      .then((cache) => Promise.all(ASSETS.map((u) =>
        fetch(new Request(u, { cache: 'reload' })).then((res) => { if (res && res.ok) return cache.put(u, res); })
      )))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  // stats.json(인스타 팔로워·게시물 수)은 캐시하지 않고 항상 네트워크에서 새로 받는다
  let path = '';
  try { path = new URL(req.url).pathname; } catch (e) {}
  if (path.slice(-10) === 'stats.json') {
    event.respondWith(fetch(new Request(req.url, { cache: 'no-store' })).catch(() => new Response('{"ok":false}', {
      status: 200, headers: { 'Content-Type': 'application/json; charset=utf-8' }
    })));
    return;
  }

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(req, { ignoreSearch: true });

    const network = fetch(req).then((res) => {
      if (res && res.status === 200 && res.type === 'basic') cache.put(req, res.clone());
      return res;
    }).catch(() => null);

    if (hit) { network; return hit; }            // 캐시 우선 + 뒤에서 갱신

    const fresh = await network;
    if (fresh) return fresh;

    if (req.mode === 'navigate') {               // 오프라인: 마지막 화면
      const fallback = await cache.match('./index.html', { ignoreSearch: true });
      if (fallback) return fallback;
    }
    return new Response('오프라인 상태입니다. 연결 후 다시 열어 주세요.', {
      status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' }
    });
  })());
});

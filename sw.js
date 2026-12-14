const CACHE_NAME = "cashflowz-v150";
const DYNAMIC_CACHE = "cashflowz-dynamic-v2";
const ASSET_VER = "112";

const JS_ASSETS = [
  `/js/storage.js?v=58`,
  `/js/utils.js?v=${ASSET_VER}`,
  `/js/charts.js?v=${ASSET_VER}`,
  `/js/components/loading-screen.js?v=58`,
  `/js/components/toast.js?v=${ASSET_VER}`,
  `/js/components/modal.js?v=${ASSET_VER}`,
  `/js/components/period-filter.js?v=58`,
  `/js/components/sort-filter.js?v=58`,
  `/js/views/dashboard.js?v=${ASSET_VER}`,
  `/js/views/transaction.js?v=${ASSET_VER}`,
  `/js/views/insight.js?v=${ASSET_VER}`,
  `/js/views/insight-detail.js?v=${ASSET_VER}`,
  `/js/views/profile.js?v=${ASSET_VER}`,
  `/js/views/setting.js?v=${ASSET_VER}`,
  `/js/modals/transaction.js?v=${ASSET_VER}`,
  `/js/modals/ai-transaction.js?v=${ASSET_VER}`,
  `/js/layout.js?v=${ASSET_VER}`,
  `/js/router.js?v=${ASSET_VER}`,
  `/js/auth.js?v=${ASSET_VER}`,
];

const STATIC_ASSETS = [
  "/",
  "/index.html",
  `/asset/wallets/cash.svg`,
  `/asset/wallets/brimo.svg`,
  `/asset/wallets/cimb.svg`,
  `/asset/wallets/dana.svg`,
  `/asset/wallets/gopay.svg`,
  `/asset/wallets/shopeepay.svg`,
  `/asset/wallets/tiktokshop.svg`,
  `/asset/wallets/shopee.svg`,
  `/manifest.json?v=${ASSET_VER}`,
  `/css/base.css?v=${ASSET_VER}`,
  `/css/layout.css?v=${ASSET_VER}`,
  `/css/views.css?v=${ASSET_VER}`,
  `/css/components.css?v=${ASSET_VER}`,
  `/css/responsive.css?v=${ASSET_VER}`,
  `/css/dashboard-doodle.css?v=${ASSET_VER}`,
  `/css/doodle-unify.css?v=${ASSET_VER}`,
  `/css/mobile-redesign.css?v=102`,
  `/css/desktop-redesign.css?v=21`,
  `/firebase/firebase-config.js?v=88`,
  `/firebase/auth.js?v=88`,
  `/firebase/firestore.js?v=88`,
  `/firebase/ai.js?v=91`,
  "/asset/logo/mark.png",
  "/asset/logo/wordmark.png",
  "/asset/logo/wordmark-564.webp",
  "/asset/logo/favicon-16.png",
  "/asset/logo/favicon-32.png",
  "/asset/logo/favicon.ico",
  "/asset/logo/icon-180.png",
  "/asset/logo/icon-192.png",
  "/asset/logo/icon-512.png",
  "/asset/logo/icon-maskable-192.png",
  "/asset/logo/icon-maskable-512.png",
];

const EXTERNAL_PRECACHE = [
  "https://cdn.jsdelivr.net/npm/lucide@0.379.0/dist/umd/lucide.min.js",
  "https://cdn.jsdelivr.net/npm/chart.js@4.4.3/dist/chart.umd.min.js",
  "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js",
  "https://www.gstatic.com/firebasejs/13.4.0/firebase-app-check.js",
  "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js",
  "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js",
  "https://www.gstatic.com/firebasejs/13.4.0/firebase-ai.js",
  "https://www.gstatic.com/firebasejs/13.4.0/firebase-analytics.js",
];

const CDN_ORIGINS = [
  "https://fonts.googleapis.com",
  "https://fonts.gstatic.com",
  "https://cdn.jsdelivr.net",
  "https://www.gstatic.com",
];

function matchCacheFallback(request) {
  return caches.match(request).then((exact) => {
    if (exact) return exact;
    return caches.match(request, { ignoreSearch: true });
  });
}

self.addEventListener("install", (event) => {
  const allLocal = [...STATIC_ASSETS, ...JS_ASSETS];
  event.waitUntil(
    Promise.all([
      caches.open(CACHE_NAME).then((cache) =>
        Promise.allSettled(
          allLocal.map((url) =>
            cache.add(url).catch(() => console.warn("[SW] Gagal cache lokal:", url))
          )
        )
      ),
      caches.open(DYNAMIC_CACHE).then((cache) =>
        Promise.allSettled(
          EXTERNAL_PRECACHE.map((url) =>
            cache.add(url).catch(() => console.warn("[SW] Gagal cache CDN:", url))
          )
        )
      ),
    ])
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== CACHE_NAME && k !== DYNAMIC_CACHE)
          .map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  const isCDN = CDN_ORIGINS.some((cdn) => url.origin.startsWith(cdn));

  if (isCDN) {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        const netFetch = fetch(event.request)
          .then((response) => {
            if (response && (response.ok || response.type === "opaque")) {
              const copy = response.clone();
              caches.open(DYNAMIC_CACHE).then((cache) => cache.put(event.request, copy));
            }
            return response;
          })
          .catch(() => cached);
        return cached || netFetch;
      })
    );
    return;
  }

  if (url.origin !== location.origin) return;

  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put("/index.html", copy));
          }
          return response;
        })
        .catch(() =>
          caches.match("/index.html").then((r) => r || caches.match("/"))
        )
    );
    return;
  }

  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return response;
      })
      .catch(() => matchCacheFallback(event.request))
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

// ManosPro Service Worker — Safe static shell caching + controlled updates
// Security policy:
// - NEVER caches HTML navigations, RSC payloads, Server Actions, private areas,
//   Supabase Auth/REST/Realtime/Storage requests, signed URLs, or responses with Set-Cookie.
// - ONLY caches same-origin immutable build assets (/_next/static/*), PWA icons,
//   selected public brand images, and the dedicated /offline fallback document.

const CACHE_PREFIX = "manospro-";
// Bump when the cache contract changes. Activation removes older ManosPro caches.
const CACHE_VERSION = "v2";
const STATIC_CACHE = `${CACHE_PREFIX}static-${CACHE_VERSION}`;
const OFFLINE_URL = "/offline";

const PRECACHE_URLS = [
  OFFLINE_URL,
  // Logo no lugar dos ícones dedicados em /icons/* até eles serem enviados ao GitHub.
  "/manospro-logo.png",
];

const PUBLIC_STATIC_ALLOWLIST = new Set([
  "/manospro-logo.png",
  "/hero-trabalhadores.png",
  "/hero-trabalhadores-banner.png",
  "/hero-cadastro.png",
]);

const BYPASS_PATH_PREFIXES = [
  "/api/",
  "/auth/",
  "/cliente",
  "/profissional",
  "/conta",
  "/admin",
  "/entrar",
  "/cadastro",
  "/redefinir-senha",
  "/.well-known/",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then(async (cache) => {
      await Promise.allSettled(
        PRECACHE_URLS.map(async (url) => {
          try {
            const response = await fetch(new Request(url, { cache: "reload" }));
            if (response.ok && isSafeToCache(response)) {
              await cache.put(url, response);
            }
          } catch {
            // Do not fail SW install if a non-critical static asset is temporarily unreachable.
          }
        })
      );
    })
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith(CACHE_PREFIX) && key !== STATIC_CACHE)
            .map((oldKey) => caches.delete(oldKey))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

function isSafeToCache(response) {
  if (!response || !response.ok) return false;
  if (response.type !== "basic") return false;
  if (response.headers.has("set-cookie")) return false;
  const cc = (response.headers.get("cache-control") || "").toLowerCase();
  if (cc.includes("no-store") || cc.includes("private")) return false;
  return true;
}

function shouldBypassRequest(request, url) {
  if (request.method !== "GET") return true;
  if (url.origin !== self.location.origin) return true;
  if (url.pathname === "/sw.js" || url.pathname === "/manifest.webmanifest") return true;
  if (url.searchParams.has("_rsc")) return true;
  if (
    request.headers.has("authorization") ||
    request.headers.get("rsc") === "1" ||
    request.headers.has("next-router-state-tree") ||
    request.headers.has("next-action")
  ) {
    return true;
  }
  return false;
}

function isPrivatePath(pathname) {
  return BYPASS_PATH_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(prefix)
  );
}

function isImmutableNextStatic(pathname) {
  return pathname.startsWith("/_next/static/");
}

function isSafePublicAsset(pathname) {
  return pathname.startsWith("/icons/") || PUBLIC_STATIC_ALLOWLIST.has(pathname);
}

async function handleNavigationFallback() {
  const cache = await caches.open(STATIC_CACHE);
  const cachedOffline = await cache.match(OFFLINE_URL);
  if (cachedOffline) return cachedOffline;

  return new Response(
    `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>Sem conexão | ManosPro</title><style>body{margin:0;font-family:system-ui,-apple-system,sans-serif;background:#F7F4EE;color:#24272B;display:flex;min-height:100vh;align-items:center;justify-content:center;padding:24px}.card{max-width:420px;background:#fff;border:1px solid #DFD8CC;border-radius:16px;padding:28px;text-align:center}h1{font-size:20px;margin:0 0 8px}p{font-size:14px;color:#565C64;line-height:1.5;margin:0 0 18px}button{background:#F28C28;color:#1B1E22;border:0;border-radius:12px;padding:12px 20px;font-weight:700;cursor:pointer}</style></head><body><div class="card"><h1>Sem conexão com a internet</h1><p>Verifique sua rede e tente novamente para continuar usando o ManosPro.</p><button onclick="location.reload()">Tentar novamente</button></div></body></html>`,
    {
      status: 503,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
      },
    }
  );
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  if (shouldBypassRequest(request, url)) {
    return;
  }

  // Document navigations: ALWAYS network-only (never cache HTML).
  // On offline/network failure, serve the dedicated neutral /offline page.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(() => handleNavigationFallback())
    );
    return;
  }

  if (isPrivatePath(url.pathname)) {
    return;
  }

  // 1) Hashed Next.js static chunks & fonts: Cache-First
  if (isImmutableNextStatic(url.pathname)) {
    event.respondWith(
      caches.open(STATIC_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        const response = await fetch(request);
        if (isSafeToCache(response)) {
          cache.put(request, response.clone()).catch(() => undefined);
        }
        return response;
      })
    );
    return;
  }

  // 2) Selected public brand assets & PWA icons: Stale-While-Revalidate
  if (isSafePublicAsset(url.pathname)) {
    event.respondWith(
      caches.open(STATIC_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        const networkPromise = fetch(request)
          .then((response) => {
            if (isSafeToCache(response)) {
              cache.put(request, response.clone()).catch(() => undefined);
            }
            return response;
          })
          .catch(() => cached);

        return cached || networkPromise;
      })
    );
  }
});

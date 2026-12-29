const CACHE_NAME = 'leonw-assets-v23';
const IMMUTABLE_CACHE = 'leonw-permanent-v2';

// Core shell + all heavy static assets cached permanently on the user's device.
const PRECACHE_SHELL = [
  '/',
  '/index.html',
  '/css/style.css',
  '/js/main.js',
  '/js/scene.js',
  '/js/donation-thanks.js'
];

const PRECACHE_PERMANENT = [
  '/assets/brand/avatar-circle.png?v=2',
  '/assets/brand/avatar-hd.png?v=2',
  '/assets/brand/favicon.svg',
  '/assets/brand/Spotify.png',
  '/assets/brand/apple-music-white.svg',
  '/assets/brand/discord.png',
  '/assets/brand/twitter.png',
  '/assets/brand/verified.svg',
  '/assets/brand/youtube.png',
  '/assets/fonts/TikTokSans.woff2',
  '/assets/fonts/DepartureMono-Regular.woff2',
  '/assets/fonts/GeistMono.woff2',
  '/assets/model/hello-mobile.glb',
  '/assets/stickers/code.webp',
  '/assets/stickers/heart.webp',
  '/assets/stickers/lightning.webp',
  '/assets/stickers/rocket.webp',
  '/assets/stickers/smiley.webp',
  '/assets/stickers/spark.webp',
  '/assets/stickers/yeah-fox.png',
  '/vendor/three.module.js',
  '/vendor/three.core.js',
  '/vendor/GLTFLoader.js',
  '/vendor/meshopt_decoder.module.js'
];

const FURRY_ASSET = /(?:^|\/)(?:avatar-(?:hd|circle)|leonw-pfp|pfp|yeah-fox|sticker-fox|yeah|fox)\.(?:png|webp|jpe?g)$|\/favicon\.(?:ico|png)$/i;
const PERMANENT_PATH = /^\/(?:assets|vendor)\/|^\/(?:favicon\.ico|pfp\.png)$/i;

const BLANK_GIF = 'R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

function isFurryAsset(pathname) {
  return FURRY_ASSET.test(pathname);
}

function urlHidesFurry(urlString) {
  try {
    return new URL(urlString).searchParams.get('furry') === 'hide';
  } catch (e) {
    return false;
  }
}

async function requestHidesFurry(event) {
  if (event.clientId) {
    const client = await self.clients.get(event.clientId);
    if (client && urlHidesFurry(client.url)) return true;
  }
  if (event.resultingClientId) {
    const client = await self.clients.get(event.resultingClientId);
    if (client && urlHidesFurry(client.url)) return true;
  }
  if (event.request.referrer && urlHidesFurry(event.request.referrer)) return true;
  return false;
}

function blankImage() {
  const bytes = Uint8Array.from(atob(BLANK_GIF), (c) => c.charCodeAt(0));
  return new Response(bytes, {
    status: 200,
    headers: { 'Content-Type': 'image/gif', 'Cache-Control': 'no-store' }
  });
}

async function neutralIcon() {
  try {
    const icon = await fetch(new URL('/assets/brand/favicon.svg', self.location.origin).href);
    if (icon && icon.ok) return icon;
  } catch (e) {}
  return blankImage();
}

// Permanent Cache-First for heavy/immutable assets (0ms local disk load, no network hit)
async function cacheFirstPermanent(request) {
  const cache = await caches.open(IMMUTABLE_CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;
  const networkResponse = await fetch(request);
  if (networkResponse && networkResponse.status === 200 && !networkResponse.redirected) {
    cache.put(request, networkResponse.clone());
  }
  return networkResponse;
}

// Instant local hit + background refresh for HTML/CSS/JS shell
function staleWhileRevalidate(request) {
  return caches.match(request).then((cachedResponse) => {
    const fetchPromise = fetch(request).then((networkResponse) => {
      if (networkResponse && networkResponse.status === 200 && !networkResponse.redirected) {
        const responseToCache = networkResponse.clone();
        caches.open(CACHE_NAME).then((cache) => {
          cache.put(request, responseToCache);
        });
      }
      return networkResponse;
    }).catch(() => cachedResponse);

    return cachedResponse || fetchPromise;
  });
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const hideOnly = clients.length > 0 && clients.every((client) => urlHidesFurry(client.url));
    const permUrls = hideOnly ? PRECACHE_PERMANENT.filter((u) => !isFurryAsset(u)) : PRECACHE_PERMANENT;
    const [shellCache, permCache] = await Promise.all([
      caches.open(CACHE_NAME),
      caches.open(IMMUTABLE_CACHE)
    ]);
    await Promise.all([
      shellCache.addAll(PRECACHE_SHELL),
      Promise.all(permUrls.map(async (u) => {
        if (!(await permCache.match(u))) {
          try { await permCache.add(u); } catch (e) {}
        }
      }))
    ]);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME && key !== IMMUTABLE_CACHE) return caches.delete(key);
        })
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  if (event.request.method !== 'GET' || url.origin !== self.location.origin) {
    return;
  }

  if (
    url.pathname.startsWith('/donate') ||
    url.searchParams.has('donation') ||
    url.searchParams.has('animation') ||
    url.pathname.includes('analytics') ||
    url.pathname.includes('/script.js') ||
    url.pathname.includes('blocked')
  ) {
    return;
  }

  if (isFurryAsset(url.pathname)) {
    event.respondWith((async () => {
      if (await requestHidesFurry(event)) {
        if (/favicon\.(?:ico|png)$|avatar-circle\.png$/i.test(url.pathname)) {
          return neutralIcon();
        }
        return blankImage();
      }
      return cacheFirstPermanent(event.request);
    })());
    return;
  }

  if (PERMANENT_PATH.test(url.pathname)) {
    event.respondWith(cacheFirstPermanent(event.request));
    return;
  }

  event.respondWith(staleWhileRevalidate(event.request));
});

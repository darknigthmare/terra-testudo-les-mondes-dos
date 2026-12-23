const CACHE = 'terra-testudo-v3.0.0';
const FILES = [
  './', './index.html', './styles.css', './manifest.webmanifest', './assets/icon.svg', './assets/terra-testudo-title-art.png',
  './src/main.js', './src/data.js', './src/state.js', './src/voyage.js', './src/chronicle.js', './src/endings.js', './src/codex.js', './src/dialogues.js', './src/achievements.js', './src/photo.js', './src/render.js', './src/scenery.js', './src/battle.js', './src/life.js', './src/world3d/world.js', './src/world3d/stage.js', './src/world3d/shaders.js', './src/world3d/fx.js', './src/world3d/mesh.js', './src/world3d/buildings.js', './src/world3d/turtle.js', './src/world3d/creatures.js', './src/world3d/regions.js', './src/music.js', './src/gamepad.js', './src/audio.js', './src/icons.js', './src/a11y.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const request = event.request;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  const freshFirst = request.mode === 'navigate' || ['document', 'script', 'style'].includes(request.destination);
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    if (freshFirst) {
      try {
        const response = await fetch(request);
        if (response.ok) await cache.put(request, response.clone());
        return response;
      } catch {
        return (await cache.match(request)) || (await cache.match('./index.html'));
      }
    }
    const cached = await cache.match(request);
    if (cached) return cached;
    try {
      const response = await fetch(request);
      if (response.ok) await cache.put(request, response.clone());
      return response;
    } catch {
      return cache.match('./index.html');
    }
  })());
});

const CACHE_NAME = 'bee3d-pwa-v3';
const ASSETS_TO_CACHE = [
    './',
    './index.html',
    './manifest.json',
    './css/styles.css',
    './icons/icon-192.png',
    './icons/icon-512.png',
    './icons/icon-maskable-512.png',
    './js/firebase-config.js',
    './js/config.js',
    './js/audio.js',
    './js/textures.js',
    './js/world.js',
    './js/player.js',
    './js/hornets.js',
    './js/bosses.js',
    './js/events.js',
    './js/network.js',
    './js/ui.js',
    './js/main.js'
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then((cache) => cache.addAll(ASSETS_TO_CACHE))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((keys) =>
            Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
        ).then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', (event) => {
    const req = event.request;
    if (req.method !== 'GET') return;

    const url = new URL(req.url);

    // Не кэшируем трафик Firebase Realtime Database, чтобы мультиплеер работал в реальном времени
    if (url.hostname.includes('firebaseio.com') || url.hostname.includes('firebasedatabase.app')) {
        return;
    }

    if (url.origin === self.location.origin) {
        event.respondWith(
            fetch(req)
                .then((res) => {
                    if (res && res.status === 200) {
                        const copy = res.clone();
                        caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
                    }
                    return res;
                })
                .catch(() => caches.match(req).then((cached) => cached || caches.match('./index.html')))
        );
    }
});

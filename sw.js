var CACHE = 'enchiridion-v16';
var CORE = [
  './',
  './index.html',
  './content.html',
  './settings.html',
  './manifest.json',
  './assets/css/style.css',
  './assets/js/app.js',
  './assets/data/translations.json',
  './assets/data/timings/william-abbott-oldfather.json',
  './assets/images/app_icon.png',
  './assets/images/app_icon_192.png',
  './assets/fonts/cinzel.woff2',
  './assets/fonts/cormorant-garamond.woff2',
  './assets/fonts/cormorant-garamond-italic.woff2',
  './assets/fonts/eb-garamond.woff2',
  './assets/fonts/literata.woff2',
  './assets/fonts/source-serif-4.woff2',
  './assets/fonts/atkinson-hyperlegible.woff2'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return cache.addAll(CORE);
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys
          .filter(function (key) {
            return key !== CACHE;
          })
          .map(function (key) {
            return caches.delete(key);
          })
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', function (event) {
  var request = event.request;
  if (request.method !== 'GET') return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then(function (response) {
          var copy = response.clone();
          caches.open(CACHE).then(function (cache) {
            cache.put(request, copy);
          });
          return response;
        })
        .catch(function () {
          // Search results link to content.html?q=...; offline, serve the cached page
          return caches.match(request, { ignoreSearch: true }).then(function (cached) {
            return cached || caches.match('./index.html');
          });
        })
    );
    return;
  }

  if (/\/assets\/audio\//.test(request.url)) {
    event.respondWith(
      caches.match(request).then(function (cached) {
        if (cached) return cached;
        return fetch(request).then(function (response) {
          if (response && response.status === 200) {
            var copy = response.clone();
            caches.open(CACHE).then(function (cache) {
              cache.put(request, copy);
            });
          }
          return response;
        });
      })
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(function (cached) {
      var network = fetch(request)
        .then(function (response) {
          if (response && response.status === 200) {
            var copy = response.clone();
            caches.open(CACHE).then(function (cache) {
              cache.put(request, copy);
            });
          }
          return response;
        })
        .catch(function () {
          return cached;
        });
      return cached || network;
    })
  );
});

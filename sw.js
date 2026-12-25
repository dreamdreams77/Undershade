// Offline support for the installed game: every file is cached on first visit; the page works with no network after that.
// Bump VERSION when files change so phones pick up the new build.
const VERSION = 'undershade-v7';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'apple-touch-icon.png', 'folk.png', 'icon-192.png', 'icon-512.png', 'icon-maskable.png', 'snuffer.png', 'snuffer_em.png', 'wick.png', 'wick_em.png', 'js/audio.js', 'js/feel.js', 'js/fx.js', 'js/harbour-data.js', 'js/harbour.js', 'js/input.js', 'js/kit.js', 'js/main.js', 'js/marsh-data.js', 'js/marsh.js', 'js/moths.js', 'js/npc.js', 'js/post.js', 'js/px.js', 'js/settings.js', 'js/shade.js', 'js/under.js', 'js/wick.js', 'js/world.js', 'lib/three.module.min.js', 'lib/addons/postprocessing/EffectComposer.js', 'lib/addons/postprocessing/MaskPass.js', 'lib/addons/postprocessing/OutputPass.js', 'lib/addons/postprocessing/Pass.js', 'lib/addons/postprocessing/ShaderPass.js', 'lib/addons/postprocessing/UnrealBloomPass.js', 'lib/addons/shaders/CopyShader.js', 'lib/addons/shaders/LuminosityHighPassShader.js', 'lib/addons/shaders/OutputShader.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET') return;
  const font = u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com';
  if (u.origin !== location.origin && !font) return;
  // the page itself: network first so updates arrive, cache when offline; everything else: cache first
  if (e.request.mode === 'navigate') { e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(VERSION).then(k => k.put('index.html', c)); return r; }).catch(() => caches.match('index.html'))); return; }
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request).then(r => { if (r.ok || r.type === 'opaque') { const c = r.clone(); caches.open(VERSION).then(k => k.put(e.request, c)); } return r; })));
});

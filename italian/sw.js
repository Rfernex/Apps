// Cache names and cleanup are scoped to Italiano, never sibling apps.
    const CACHE = 'italiano-cui-60e7923df662';
    const SHELL = ['../shared/motion.css?v=1', '../shared/motion.mjs?v=1', "./news.mjs?v=2", "./news.css?v=1", "./data/news.json", "./index.html", "./style.css?v=type-checklist-6", "./app.mjs?v=type-checklist-6", "./language-coach.mjs?v=writing-coach-9", "../shared/openrouter.mjs?v=route-errors-3", "./core.mjs", "./themes.mjs", "./imports.mjs", "./import-ui.mjs", "./book-import.mjs", "./book-analysis.mjs", "../shared/literature.mjs?v=5", "../shared/literature-ui.mjs?v=5", "../shared/literature.css?v=3", "./verb-meanings.mjs?v=history-reading-aids-36", "./manifest.webmanifest", "./icon-192.png", "./data/vocabulary.json?v=reference-cards-1", "./data/sentences.json", "./data/lessons.json?v=booklet-58-1", "./data/exercises.json", "./data/verbs-core.json", "./data/verb-index.json", "./data/references.json?v=booklet-58-1", "./data/supplements.json", "./manifest.webmanifest?v=amphitheatre-3", "./icon-180.png?v=amphitheatre-3", "./icon-192.png?v=amphitheatre-3", "./icon-512.png?v=amphitheatre-3"];
    self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
    self.addEventListener('activate', e => e.waitUntil((async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter(k => k.startsWith('italiano-') && k !== CACHE).map(k => caches.delete(k)));
      await self.clients.claim();
    })()));
    self.addEventListener('fetch', e => {
      const url = new URL(e.request.url);
      // The shared AI client lives beside the app folders and is part of this app's shell.
      const shared = new URL('../shared/', self.location).pathname;
      if (e.request.method !== 'GET' || url.origin !== self.location.origin || !(url.pathname.startsWith(new URL('./', self.location).pathname) || url.pathname.startsWith(shared))) return;
      if (e.request.mode === 'navigate') {
        e.respondWith(fetch(e.request).then(response => {
          if (!response.ok) throw new Error('Page unavailable');
          const copy = response.clone();
          e.waitUntil(caches.open(CACHE).then(c => c.put('./index.html', copy)));
          return response;
        }).catch(() => caches.match('./index.html')));
        return;
      }
      // Refresh app code and changing lesson data online, retaining offline copies.
      if (/\.(?:mjs|js)$/.test(url.pathname)||/\/data\/(?:news|lessons|references)\.json$/.test(url.pathname)) {
        e.respondWith(fetch(e.request,{cache:'no-store'}).then(response => {
          if (response.ok) { const copy = response.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copy))); }
          return response;
        }).catch(() => caches.match(e.request)));
        return;
      }
      e.respondWith(caches.open(CACHE).then(async cache => {
        const hit = await cache.match(e.request);
        if (hit) return hit;
        const response = await fetch(e.request);
        if (response.ok) { const copy = response.clone(); e.waitUntil(cache.put(e.request, copy)); }
        return response;
      }));
    });

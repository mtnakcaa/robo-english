const V='egp-v51';
const FILES=['./','index.html','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png','icons/icon-maskable-512.png',
'fonts/baloo-2-latin-800.woff2','fonts/baloo-2-latin-ext-800.woff2','fonts/nunito-latin-500.woff2','fonts/nunito-latin-ext-500.woff2','fonts/nunito-latin-700.woff2','fonts/nunito-latin-ext-700.woff2','fonts/nunito-latin-800.woff2','fonts/nunito-latin-ext-800.woff2','fonts/atk-latin-400.woff2','fonts/atk-latin-ext-400.woff2','fonts/atk-latin-700.woff2','fonts/atk-latin-ext-700.woff2','fonts/andika-latin-400.woff2','fonts/andika-latin-ext-400.woff2','fonts/andika-latin-700.woff2','fonts/andika-latin-ext-700.woff2'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V&&!k.startsWith('robo-')).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;
  if(e.request.mode==='navigate'){const sub=new URL(e.request.url).pathname.includes('/yeni/');if(sub){e.respondWith(fetch(e.request).then(r=>{const c=r.clone();caches.open('robo-yeni-1').then(x=>x.put(e.request,c));return r}).catch(()=>caches.open('robo-yeni-1').then(x=>x.match(e.request))));return}
    e.respondWith(fetch(e.request).then(r=>{const c=r.clone();caches.open(V).then(x=>x.put('index.html',c));return r}).catch(()=>caches.match('index.html')));return}
  {const pn=new URL(e.request.url).pathname;
   if(pn.endsWith('/audio/manifest.json')){e.respondWith(fetch(e.request).then(x=>{if(x.ok){const c=x.clone();caches.open('robo-audio-1').then(k=>k.put('audio/manifest.json',c))}return x}).catch(()=>caches.open('robo-audio-1').then(k=>k.match('audio/manifest.json'))));return}
   if(pn.includes('/assets/')&&pn.endsWith('.js')){e.respondWith(fetch(e.request).then(x=>{if(x.ok){const y=x.clone();caches.open('robo-assets-1').then(c=>c.put(e.request,y))}return x}).catch(()=>caches.match(e.request)));return}
   if(pn.includes('/assets/')){e.respondWith(caches.open('robo-assets-1').then(c=>c.match(e.request).then(r=>{const f=fetch(e.request).then(x=>{if(x.ok)c.put(e.request,x.clone());return x}).catch(()=>r);return r||f})));return}
   if(pn.includes('/audio/')&&pn.endsWith('.mp3')){e.respondWith(caches.open('robo-audio-1').then(c=>c.match(e.request).then(r=>r||fetch(e.request).then(x=>{if(x.ok)c.put(e.request,x.clone());return x}))));return}}
  if(new URL(e.request.url).pathname.includes('/voice/')){e.respondWith(caches.open('robo-voice-rt-1').then(c=>c.match(e.request).then(r=>r||fetch(e.request).then(x=>{if(x.ok)c.put(e.request,x.clone());return x}))));return}
  e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request)))});

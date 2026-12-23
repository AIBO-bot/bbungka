const V='bbungka-aff544ef49',FILES=["./", "net.js", "mqtt.min.js", "manifest.webmanifest", "icon-192.png", "icon-512.png", "icon-180.png"];
addEventListener('install',e=>{skipWaiting();e.waitUntil(caches.open(V).then(c=>c.addAll(FILES)))});
addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V&&x!=='bbungka-font').map(x=>caches.delete(x)))).then(()=>clients.claim())));
addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET')return;
 if(/^fonts\.(googleapis|gstatic)\.com$/.test(u.host))return e.respondWith(caches.open('bbungka-font').then(async c=>await c.match(e.request)||fetch(e.request).then(r=>{c.put(e.request,r.clone());return r})));
 if(u.origin!==location.origin)return;
 // 새 버전이 있으면 새 것을, 인터넷이 없으면 저장해 둔 것을 씀
 e.respondWith(fetch(e.request).then(r=>{if(r.ok)caches.open(V).then(c=>c.put(e.request,r.clone()));return r.clone()}).catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||caches.match('./'))))});

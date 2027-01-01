// Cache only the versioned public shell. Never intercept other pages,
// query strings, app data, exports, or cross-origin requests.
const prefix='memento-shell-';
const cacheName=prefix+'__BUILD__';
const assets=__ASSETS__;
const absolute=name=>new URL(name,self.registration.scope).href;
const allowed=new Set(assets.map(absolute));
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(cacheName);
    await cache.addAll(assets.map(name=>new Request(absolute(name),{cache:'reload',credentials:'omit'})));
  })());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==cacheName)await caches.delete(key);
    await self.clients.claim();
  })());
});
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET')return;
  const url=request.url===absolute('index.html')?absolute('./'):request.url;
  if(!allowed.has(url))return;
  event.respondWith((async()=>{
    try{
      const cache=await caches.open(cacheName);
      const response=await cache.match(url);
      if(response)return response;
    }catch{/* Browser may have evicted the cache. */}
    return fetch(request);
  })());
});

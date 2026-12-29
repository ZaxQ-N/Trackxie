// Deploy at /sw.js alongside the previous frontend when retiring V2.
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const key of await caches.keys())if(key.startsWith('trackxie-'))await caches.delete(key)
  await self.registration.unregister()
})()))

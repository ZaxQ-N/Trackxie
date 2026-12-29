// Only public assets belong here. Account data is stored separately in IndexedDB.
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(shell.map(path=>new Request(path,{cache:'reload'})))))
})
self.addEventListener('message',event=>{
  if(event.data!=='activate')return
  event.waitUntil((async()=>{
    const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true})
    if(windows.some(client=>client.id!==event.source.id))event.source.postMessage('other-tabs')
    else await self.skipWaiting()
  })())
})
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for(const key of await caches.keys()){
      if(key.startsWith('trackxie-')&&key!==cacheName)await caches.delete(key)
    }
    await self.clients.claim()
  })())
})
self.addEventListener('fetch',event=>{
  const req=event.request, url=new URL(req.url)
  if(req.method!=='GET'||url.origin!==self.location.origin||req.headers.has('authorization'))return
  const home=req.mode==='navigate'&&url.pathname==='/'
  if(url.search&&!home)return
  const ocr=['/ocr/worker.min.js','/ocr/tesseract-core-lstm.wasm.js','/ocr/ind.traineddata.gz'].includes(url.pathname)
  if(!shell.includes(url.pathname)&&!ocr)return
  event.respondWith((async()=>{
    const cache=await caches.open(cacheName).catch(()=>null)
    if(!cache)return fetch(req)
    // Keep HTML and hashed scripts on the same release. Never store callback URLs.
    const cached=await cache.match(home?'/':req,{ignoreVary:true}).catch(()=>null)
    if(cached&&url.pathname==='/manifest.webmanifest'){
      try{
        const manifest=await fetch(req)
        return manifest.ok?manifest:cached
      }catch{return cached}
    }
    if(cached)return cached
    const response=await fetch(req)
    if(ocr&&response.ok)await cache.put(req,response.clone()).catch(()=>{})
    return response
  })())
})

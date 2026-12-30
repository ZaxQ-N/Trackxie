// Only public assets belong here. Account data is stored separately in IndexedDB.
const lazyScript=path=>/^\/assets\/(?:charts|ocr)-[\w-]+\.js$/.test(path)
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(cacheName)
    await cache.addAll(shell.map(path=>new Request(path,{cache:'reload'})))
    await self.skipWaiting()
  })())
})
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(cacheName)
    for(const key of await caches.keys()){
      if(!key.startsWith('trackxie-')||key===cacheName)continue
      // An open form may still need a lazy module from the preceding release.
      const previous=await caches.open(key)
      for(const req of await previous.keys()){
        const {origin,pathname,search}=new URL(req.url)
        if(origin===self.location.origin&&!search&&lazyScript(pathname)&&!shell.includes(pathname)){
          const response=await previous.match(req)
          if(response)await cache.put('/previous'+pathname,response).catch(()=>{})
        }
      }
      await caches.delete(key)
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
  const current=shell.includes(url.pathname)
  if(!current&&!ocr&&!lazyScript(url.pathname))return
  event.respondWith((async()=>{
    const cache=await caches.open(cacheName).catch(()=>null)
    if(!cache)return fetch(req)
    // Keep HTML and hashed scripts on the same release. Never store callback URLs.
    const key=home?'/':current||ocr?req:'/previous'+url.pathname
    const cached=await cache.match(key,{ignoreVary:true}).catch(()=>null)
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

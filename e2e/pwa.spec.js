import {test,expect} from '@playwright/test'
import {localData} from '../src/finance.js'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync} from 'node:fs'

test.use({viewport:{width:360,height:800},hasTouch:true,isMobile:true})

test('geser jari melintasi tombol tambah, batal dan tap biasa',async({page,context,browserName})=>{
  test.skip(browserName!=='chromium','Gestur sentuh memakai input Chromium')
  await page.goto('/')
  const input=await context.newCDPSession(page)
  const touch=async(type,selector)=>{
    const rect=selector&&await page.locator(selector).boundingBox()
    const touchPoints=rect?[{x:rect.x+rect.width/2,y:rect.y+rect.height/2}]:[]
    await input.send('Input.dispatchTouchEvent',{type,touchPoints})
  }
  const activity='[data-view=activity]',profile='[data-view=settings]'
  await page.tap(activity)
  await touch('touchStart',activity)
  await touch('touchMove','#add')
  await touch('touchMove',profile)
  await expect(page.locator(activity)).toHaveAttribute('aria-current','page')
  await touch('touchEnd')
  await expect(page.locator(profile)).toHaveAttribute('aria-current','page')
  await touch('touchStart',profile)
  await touch('touchMove',activity)
  await touch('touchCancel')
  await expect(page.locator(profile)).toHaveAttribute('aria-current','page')
  await expect(page.locator('#tabIndicator')).toHaveCSS('transform','none')
  await expect(page.locator('#actions')).toBeHidden()
  await page.tap('#add')
  await expect(page.locator('#actions')).toBeVisible()
})

test('Profil terbuka mengikuti perubahan Windows saat Realtime putus',async({page,context})=>{
  await page.clock.install()
  const data=localData()
  let version=1
  await context.routeWebSocket('**/*',()=>{})
  await context.route('https://**/*',route=>{
    if(!route.request().url().endsWith('/trackxie_read'))return route.abort()
    const changed=route.request().postDataJSON().known!==version
    return route.fulfill({contentType:'application/json',body:JSON.stringify(changed?{version,data}:null)})
  })
  await page.goto('http://127.0.0.1:4288/')
  await page.evaluate(()=>localStorage.setItem('sb-trackxie-test-auth-token',JSON.stringify({
    user:{id:crypto.randomUUID()},access_token:'test',refresh_token:'test',expires_at:Math.floor(Date.now()/1000)+3600
  })))
  const ready=page.waitForResponse(r=>r.url().endsWith('/trackxie_read')&&r.request().postDataJSON().known===1)
  await page.reload()
  await ready
  await page.click('[data-view=settings]')
  await expect(page.locator('#categories')).toContainText('Makanan')
  data.categories[0].name='Windows otomatis'
  version++
  await page.clock.fastForward(15500)
  await expect(page.locator('#categories')).toContainText('Windows otomatis')
  await expect(page.locator('#status')).toBeEmpty()
})

test('Profil memulihkan sinkronisasi lambat dan tab tertahan tanpa reload',async({page,context})=>{
  test.setTimeout(40000)
  const owner=crypto.randomUUID(),data=localData()
  let version=1,paused=false
  const gate=Promise.withResolvers()
  await context.routeWebSocket('**/*',()=>{})
  await context.route('https://**/*',async route=>{
    if(!route.request().url().endsWith('/trackxie_read'))return route.abort()
    if(paused)await gate.promise
    const changed=route.request().postDataJSON().known!==version
    await route.fulfill({contentType:'application/json',body:JSON.stringify(changed?{version,data}:null)})
  })
  await page.goto('http://127.0.0.1:4288/')
  await page.evaluate(id=>localStorage.setItem('sb-trackxie-test-auth-token',JSON.stringify({
    user:{id},access_token:'test',refresh_token:'test',expires_at:Math.floor(Date.now()/1000)+3600
  })),owner)
  await page.reload()
  await page.click('[data-view=settings]')
  await expect(page.locator('#categories')).toContainText('Makanan')
  const resume=()=>page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')))
  paused=true
  data.categories[0].name='Uji Sinkron 47 Windows'
  version++
  await resume()
  await expect(page.locator('#status')).toContainText('Memperbarui')
  await expect(page.locator('#retry')).toBeHidden({timeout:500})
  paused=false
  gate.resolve()
  await expect(page.locator('#categories')).toContainText('Uji Sinkron 47 Windows')
  await expect(page.locator('#status')).toBeEmpty()
  await page.evaluate(id=>new Promise(resolve=>{
    navigator.locks.request('trackxie:'+id,()=>new Promise(release=>{
      window.releaseBook=release
      resolve()
    }))
  }),owner)
  data.categories[0].name='Pulih tanpa reload'
  version++
  await resume()
  await expect(page.locator('#status')).toContainText('tab',{timeout:13000})
  await expect(page.locator('#retry')).toBeVisible()
  await page.evaluate(()=>window.releaseBook())
  await page.click('#retry')
  await expect(page.locator('#categories')).toContainText('Pulih tanpa reload')
  await expect(page.locator('#status')).toBeEmpty()
})

test('manifest, ikon, dialog Android dan keyboard pendek',async({page})=>{
  await page.goto('/')
  await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true))
  const manifest=await page.evaluate(()=>fetch('/manifest.webmanifest').then(r=>r.json()))
  expect(manifest).toMatchObject({id:'/',scope:'/',start_url:'/',display:'standalone'})
  expect(manifest.icons.map(i=>i.src)).toEqual(['/trackxie-192.png','/trackxie-512.png','/trackxie-512.png'])
  await expect(page.locator('link[rel=icon][sizes="32x32"]')).toHaveAttribute('href','/trackxie-32.png')
  await expect(page.locator('link[rel=apple-touch-icon]')).toHaveAttribute('href','/trackxie-192.png')
  await expect(page.locator('header img')).toHaveAttribute('src','/trackxie-192.png')
  await expect(page.locator('#logout')).toBeHidden()
  const icon=manifest.icons.find(i=>i.purpose==='maskable')
  expect(await page.evaluate(async src=>{
    const img=new Image()
    img.src=src
    await img.decode()
    return [img.naturalWidth,img.naturalHeight]
  },icon.src)).toEqual([512,512])
  await page.click('#add')
  await page.click('#receipt')
  await page.locator('#file').dispatchEvent('cancel')
  await expect(page.locator('#save')).toBeDisabled()
  await page.keyboard.press('Escape')
  await expect(page.locator('dialog[open]')).toHaveCount(0)
  await page.click('#expense')
  await page.setViewportSize({width:360,height:335})
  await page.fill('[name=amount]','1234')
  await expect(page.locator('#save')).toBeInViewport({ratio:1})
  await expect(page.locator('[name=amount]')).toHaveAttribute('inputmode','numeric')
  await page.keyboard.press('Escape')
  await expect(page.locator('#total')).toHaveText('Rp0')
  await expect(page.locator('#dashboard')).toBeVisible()
})

test('Google PKCE, pergantian akun, logout antartab dan cache publik',async({context,page})=>{
  const home='http://127.0.0.1:4288/'
  const users=[crypto.randomUUID(),crypto.randomUUID()]
  let account=0,challenge,exchanged=false
  const books=users.map((_,i)=>{
    const data=localData()
    if(!i)data.entries.push({kind:'income',id:crypto.randomUUID(),memo:'Khusus A',amount:53700,
      day:'2025-01-01',wallet:data.wallets[0].id,category:null,stamp:1,destination:null,fee:0})
    return {data,version:1}
  })
  await context.routeWebSocket('**/*',()=>{})
  await context.route('https://**/*',async route=>{
    const req=route.request(),url=new URL(req.url()),params=url.searchParams
    expect(url.origin).toBe('https://trackxie-test.supabase.co')
    if(url.pathname==='/auth/v1/authorize'){
      expect(params.get('provider')).toBe('google')
      expect(params.get('prompt')).toBe('select_account')
      expect(params.get('redirect_to')).toBe(home)
      expect(params.get('code_challenge_method').toLowerCase()).toBe('s256')
      challenge=params.get('code_challenge')
      return route.fulfill({status:302,headers:{location:home+'?code=test-code'}})
    }
    if(url.pathname==='/auth/v1/token'){
      expect(params.get('grant_type')).toBe('pkce')
      const {auth_code,code_verifier}=req.postDataJSON()
      expect(auth_code).toBe('test-code')
      expect(createHash('sha256').update(code_verifier).digest('base64url')).toBe(challenge)
      exchanged=true
      return route.fulfill({json:{user:{id:users[account],email:account+'@example.test'},
        access_token:'test-'+account,refresh_token:'test',expires_in:3600,token_type:'bearer'}})
    }
    if(url.pathname==='/auth/v1/logout')return route.fulfill({status:204})
    expect(url.pathname).toBe('/rest/v1/rpc/trackxie_read')
    const {owner_id,known}=req.postDataJSON()
    const index=users.indexOf(owner_id)
    expect(req.headers().authorization).toBe('Bearer test-'+index)
    return route.fulfill({contentType:'application/json',body:JSON.stringify(known===1?null:books[index])})
  })
  await page.goto(home)
  await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true))
  await page.click('#google')
  await expect(page.locator('#total')).toHaveText('Rp53.700')
  expect(exchanged).toBe(true)
  await expect(page).toHaveURL(home)
  const tab=await context.newPage()
  await tab.goto(home)
  await tab.click('#rows button')
  await expect(tab.locator('[name=memo]')).toHaveValue('Khusus A')
  await page.click('[data-view=settings]')
  await expect(page.locator('#logout')).toBeInViewport({ratio:1})
  await page.screenshot({path:test.info().outputPath('profil-360.png')})
  await page.click('#logout')
  await expect(page.locator('#cancelExit')).toBeFocused()
  await page.screenshot({path:test.info().outputPath('keluar-360.png')})
  await page.keyboard.press('Escape')
  await expect(page.locator('#exitDialog')).toBeHidden()
  await page.click('#logout')
  await page.click('#cancelExit')
  await expect(page.locator('#identity')).toHaveText('0@example.test')
  await page.click('#logout')
  await page.click('#confirmExit')
  for(const p of [page,tab]){
    await expect(p.locator('#signin')).toBeVisible()
    await expect(p.locator('#total')).toBeEmpty()
    await expect(p.locator('[name=memo]')).toHaveValue('')
    await expect(p.locator('dialog[open]')).toHaveCount(0)
  }
  account=1
  await page.reload()
  await expect(page.locator('#signin')).toBeVisible()
  await expect(page.locator('#identity')).toBeEmpty()
  await page.click('#google')
  for(const p of [page,tab]){
    await expect(p.locator('#total')).toHaveText('Rp0')
    await expect(p.locator('body')).not.toContainText('Khusus A')
  }
  const urls=await page.evaluate(async()=>Promise.all((await caches.keys()).map(async key=>
    (await (await caches.open(key)).keys()).map(req=>req.url))))
  expect(urls.flat().length).toBeGreaterThan(0)
  for(const url of urls.flat()){
    expect(url.startsWith(home)).toBe(true)
    expect(new URL(url).search).toBe('')
  }
})

test('browser tanpa Web Locks tidak boleh menyimpan tanpa penguncian',async({page})=>{
  await page.addInitScript(()=>Object.defineProperty(navigator,'locks',{value:undefined}))
  await page.goto('/')
  await expect(page.locator('#status')).toContainText('Perbarui browser')
  await expect(page.locator('#add')).toBeHidden()
})

for(const offline of [true,false])test(offline?'logout Android offline tanpa catatan tertunda':'logout saat data akun gagal dimuat',async({page,context})=>{
  const home='http://127.0.0.1:4288/'
  const storage='sb-trackxie-test-auth-token'
  let logouts=0
  await context.routeWebSocket('**/*',()=>{})
  await context.route('https://**/*',route=>{
    const url=new URL(route.request().url())
    if(url.pathname==='/auth/v1/logout'){
      expect(url.searchParams.get('scope')).toBe('local')
      logouts++
      return offline?route.abort('internetdisconnected'):route.fulfill({status:204})
    }
    if(!offline)return route.fulfill({status:400,json:{message:'test'}})
    return route.fulfill({json:{data:localData(),version:1}})
  })
  await page.goto(home)
  await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true))
  await page.evaluate(key=>localStorage.setItem(key,JSON.stringify({
    user:{id:crypto.randomUUID(),email:'keluar@example.test'},access_token:'test',
    refresh_token:'test',expires_at:Math.floor(Date.now()/1000)+3600
  })),storage)
  await page.reload()
  if(offline){
    await page.click('[data-view=settings]')
    await context.setOffline(true)
    await expect(page.locator('#status')).toContainText('Offline')
    await page.tap('#logout')
  }else{
    await expect(page.locator('#status')).toContainText('Sinkronisasi belum berhasil')
    await page.tap('#logoutFallback')
  }
  await page.tap('#confirmExit')
  await expect(page.locator('#signin')).toBeVisible()
  await expect(page.locator('#identity')).toBeEmpty()
  await expect(page.locator('#logoutFallback')).toBeHidden()
  expect(await page.evaluate(key=>localStorage.getItem(key),storage)).toBeNull()
  if(!offline){
    await expect(page.locator('#loginMessage')).toContainText('Kamu sudah keluar')
    expect(logouts).toBe(1)
  }
  await page.reload()
  await expect(page.locator('#signin')).toBeVisible()
  await expect(page.locator('body')).not.toContainText('keluar@example.test')
  await expect(page.locator('#total')).toBeEmpty()
})

test('sesi habis saat offline menutup data dan formulir terbuka',async({page,context})=>{
  const home='http://127.0.0.1:4288/'
  await page.clock.install()
  await context.routeWebSocket('**/*',()=>{})
  await context.route('https://**/*',route=>{
    if(!route.request().url().endsWith('/trackxie_read'))return route.abort()
    return route.fulfill({json:{data:localData(),version:0}})
  })
  await page.goto(home)
  await page.evaluate(()=>localStorage.setItem('sb-trackxie-test-auth-token',JSON.stringify({
    user:{id:crypto.randomUUID()},access_token:'test',refresh_token:'test',expires_at:Math.floor(Date.now()/1000)+600
  })))
  await page.reload()
  await page.click('#expense')
  await page.fill('[name=memo]','Rahasia')
  await context.setOffline(true)
  await expect(page.locator('#status')).toContainText('Terakhir sinkron')
  await page.clock.fastForward(610000)
  await expect(page.locator('#signin')).toBeVisible()
  await expect(page.locator('dialog[open]')).toHaveCount(0)
  await expect(page.locator('[name=memo]')).toHaveValue('')
  await expect(page.locator('#total')).toBeEmpty()
})

test('pembaruan otomatis per tab menunggu formulir dan Urungkan tanpa klik',async({page,context})=>{
  const file='.superpowers/test-v2/sw.js'
  const worker=readFileSync(file,'utf8')
  const next=worker.replace(/cacheName="trackxie-\d+"/,'cacheName="trackxie-next"')
  await page.goto('/')
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller)
  expect(await page.evaluate(()=>performance.getEntriesByType('navigation')[0].type)).toBe('navigate')
  await page.evaluate(async()=>{
    const cache=await caches.open((await caches.keys())[0])
    await cache.put('/assets/ocr-old.js',new Response('old module'))
  })
  const tab=await context.newPage()
  await tab.goto('/')
  await tab.click('[data-view=settings]')
  await page.click('#income')
  await page.fill('[name=amount]','7777')
  await page.fill('[name=memo]','Uang saku')
  try{
    writeFileSync(file,next)
    const updated=tab.waitForEvent('load',{timeout:10000})
    await tab.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')))
    await updated
    await expect(tab.locator('#settings')).toBeVisible()
    expect(await page.evaluate(()=>fetch('/assets/ocr-old.js').then(r=>r.text()))).toBe('old module')
    await expect(page.locator('#toast')).toBeHidden()
    await expect(page.locator('[name=amount]')).toHaveValue('7777')
    await expect(page.locator('[name=memo]')).toHaveValue('Uang saku')
    const resumed=page.waitForEvent('load',{timeout:12000})
    await page.click('#save')
    await page.click('#rows button')
    page.once('dialog',dialog=>dialog.accept())
    await page.click('#remove')
    await expect(page.locator('#undo')).toHaveText('Urungkan')
    await expect(page.locator('#undo')).toBeVisible()
    await page.click('#undo')
    await resumed
    await expect(page.locator('#total')).toHaveText('Rp7.777')
    await expect(page.locator('#rows button')).toHaveCount(1)
    expect(await page.evaluate(()=>caches.keys())).toEqual(['trackxie-next'])
  }finally{writeFileSync(file,worker)}
})

test('versi tidak lengkap ditolak, pembaruan dicoba lagi saat online',async({page})=>{
  const file='.superpowers/test-v2/sw.js'
  const worker=readFileSync(file,'utf8')
  const next=worker.replace(/cacheName="trackxie-\d+"/,'cacheName="trackxie-retry"')
  await page.goto('/')
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller)
  try{
    // Duplicate URLs make cache.addAll reject the whole release.
    writeFileSync(file,next.replace('const shell=[','const shell=["/",'))
    const rejected=await page.evaluate(async()=>{
      const reg=await navigator.serviceWorker.ready
      const active=reg.active
      return new Promise(resolve=>{
        reg.onupdatefound=()=>{
          const worker=reg.installing
          worker.onstatechange=()=>{
            if(worker.state==='redundant')resolve(reg.active===active)
          }
        }
        window.dispatchEvent(new Event('online'))
      })
    })
    expect(rejected).toBe(true)
    await expect(page.locator('#total')).toHaveText('Rp0')
    writeFileSync(file,next)
    const loaded=page.waitForEvent('load',{timeout:10000})
    await page.evaluate(()=>window.dispatchEvent(new Event('online')))
    await loaded
    await expect(page.locator('#total')).toHaveText('Rp0')
    expect(await page.evaluate(()=>caches.keys())).toEqual(['trackxie-retry'])
  }finally{writeFileSync(file,worker)}
})

test('foto struk 8 MP dengan orientasi EXIF dan gambar buram tetap perlu dikonfirmasi',async({page})=>{
  test.setTimeout(60000)
  await page.goto('/')
  await page.click('#add')
  await page.click('#receipt')
  const image=await page.evaluate(()=>{
    const c=document.createElement('canvas')
    c.width=3200
    c.height=2500
    const ctx=c.getContext('2d')
    ctx.fillStyle='white'
    ctx.fillRect(0,0,c.width,c.height)
    ctx.translate(0,c.height)
    ctx.rotate(-Math.PI/2)
    ctx.fillStyle='black'
    ctx.font='95px Arial'
    const lines=['Kantin','12 Januari 2025','Total Rp18.000']
    lines.forEach((t,i)=>ctx.fillText(t,160,300+i*200))
    return c.toDataURL('image/jpeg').split(',')[1]
  })
  const jpeg=Buffer.from(image,'base64')
  const orientation=Buffer.from('ffe1002245786966000049492a0008000000010012010300010000000600000000000000','hex')
  await page.setInputFiles('#file',{name:'kamera.jpg',mimeType:'image/jpeg',
    buffer:Buffer.concat([jpeg.subarray(0,2),orientation,jpeg.subarray(2)])})
  await expect(page.locator('[name=amount]')).toHaveValue('18000',{timeout:25000})
  await expect(page.locator('[name=day]')).toHaveValue('2025-01-12')
  const blurry=await page.evaluate(()=>{
    const c=document.createElement('canvas')
    const ctx=c.getContext('2d')
    ctx.filter='blur(20px)'
    ctx.fillText('Total Rp10.000',80,80)
    return c.toDataURL().split(',')[1]
  })
  await page.setInputFiles('#file',{name:'buram.png',mimeType:'image/png',buffer:Buffer.from(blurry,'base64')})
  await expect(page.locator('#save')).toBeEnabled({timeout:20000})
  await expect(page.locator('[name=amount]')).toHaveValue('')
  await expect(page.locator('[name=day]')).toHaveValue('')
  await expect(page.locator('#total')).toHaveText('Rp0')
})

// Only the public login. No session, form interaction, service worker, API or configurable target.
import test from 'node:test'
import assert from 'node:assert/strict'
import {engines,launch,sizes,monitor,layout} from './browser.mjs'

const home='https://trackxie.netlify.app/'
for(const engine of engines)test('Netlify GET / + refresh · '+engine.name(),async t=>{
  const browser=await launch(engine,t)
  if(!browser)return
  const context=await browser.newContext({locale:'id-ID',serviceWorkers:'block',reducedMotion:'reduce'})
  await context.route('**/*',route=>{
    const r=route.request(),url=new URL(r.url())
    const allowed=url.origin===new URL(home).origin&&r.method()==='GET'&&
      (url.pathname==='/'||url.pathname==='/.netlify/scripts/hud'||/^\/(?:assets\/[\w.-]+|favicon\.ico|manifest\.webmanifest|trackxie-\d+\.png|logo\.png)$/.test(url.pathname))
    if(!allowed)t.diagnostic('Diblokir oleh tes '+r.method()+' '+url.origin+url.pathname)
    return allowed?route.continue():route.abort()
  })
  await context.routeWebSocket('**/*',socket=>socket.close())
  const page=await context.newPage()
  const issues=monitor(page)
  const assets=new Set()
  page.on('response',r=>{if(r.status()===200)assets.add(r.request().resourceType())})
  page.setDefaultTimeout(15000)
  for(const nav of ['direct','refresh']){
    assets.clear()
    // Playwright routing disables the HTTP cache. Reload goes to the network.
    const res=await (nav==='direct'?page.goto(home):page.reload())
    t.diagnostic(nav+' HTTP '+res.status()+' '+page.url()+' CSP='+!!res.headers()['content-security-policy'])
    assert.equal(res.status(),200)
    assert.equal(page.url(),home)
    await page.locator('#signin h1').waitFor()
    await page.locator('#google').waitFor()
    await page.waitForLoadState('networkidle')
    assert.ok(assets.has('script')&&assets.has('stylesheet'))
    for(const [width,height] of sizes){
      await page.setViewportSize({width,height})
      await layout(page,'#signin,#login input,#login button')
      t.diagnostic(nav+' '+width+'x'+height+' OK')
    }
  }
  assert.deepEqual(issues,[])
})

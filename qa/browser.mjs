import {chromium,firefox,webkit} from 'playwright'
import {existsSync} from 'node:fs'
import assert from 'node:assert/strict'

export const engines=[chromium,firefox,webkit]
export const sizes=[[375,812],[768,1024],[1440,900]]
export async function launch(engine,t){
  const fallback=engine===chromium&&process.platform==='win32'&&existsSync('C:/Program Files/Google/Chrome/Application/chrome.exe')
  const installed=existsSync(engine.executablePath())
  if(!installed&&!fallback){t.skip(engine.name()+' belum terpasang');return}
  const browser=await engine.launch(installed?{}:{channel:'chrome'})
  t.after(()=>browser.close())
  t.diagnostic(engine.name()+' '+browser.version())
  return browser
}
export async function layout(page,selector){
  await page.evaluate(()=>document.fonts.ready)
  const problems=await page.evaluate(selector=>{
    const errors=[]
    const w=document.documentElement.clientWidth
    if(document.documentElement.scrollWidth>w+1)errors.push('halaman melebar')
    for(const el of document.querySelectorAll(selector)){
      const r=el.getBoundingClientRect()
      if(!r.width||!r.height)continue
      if(r.left< -1||r.right>w+1||el.scrollWidth>el.clientWidth+1)
        errors.push((el.id||el.className||el.tagName)+' lebar '+el.scrollWidth+'/'+el.clientWidth)
      const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)
      if(el.matches('button,input')&&r.top>=0&&r.bottom<=innerHeight&&
         !el.contains(hit))errors.push((el.id||el.className||el.name)+' y='+Math.round(r.y+r.height/2)+' tertutup '+(hit?.closest('button,nav,dialog')?.id||hit?.tagName))
    }
    return errors
  },selector)
  assert.deepEqual(problems,[],page.viewportSize().width+'px '+problems.join(', '))
}
export function monitor(p){
  const issues=[]
  p.on('pageerror',e=>issues.push('pageerror '+e.name))
  p.on('console',m=>{
    if(m.type()==='error'){
      const {url,lineNumber}=m.location()
      issues.push('console '+new URL(url||p.url()).pathname+':'+lineNumber+' '+m.text().replace(/https?:\/\/\S+/g,'[url]').slice(0,120))
    }
  })
  p.on('requestfailed',r=>issues.push('gagal '+new URL(r.url()).pathname+' '+r.failure()?.errorText))
  p.on('response',r=>{if(r.status()>=400)issues.push(r.status()+' '+new URL(r.url()).pathname)})
  return issues
}

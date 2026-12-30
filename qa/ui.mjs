import test,{before,after} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {expect} from '@playwright/test'
import {engines,launch,sizes,monitor,layout} from './browser.mjs'
import {serve,base,signin} from './local.mjs'
import {today} from '../src/ledger.js'
import {shift} from '../src/finance.js'

const stop=[]
before(async()=>{stop.push(await serve('test-v2',4367));stop.push(await serve('test-sync',4368))})
after(async()=>{for(const close of stop)await close()})
const view=(p,id)=>p.click('[data-view='+id+']')
const amount='#entry [name=amount]',memo='#entry [name=memo]',day='#entry [name=day]'
const text=(p,sel,s)=>expect(p.locator(sel)).toHaveText(s)
const done=p=>p.locator('#editor').waitFor({state:'hidden'})
async function save(p,n,desc,double=false){
  await p.fill(amount,String(n))
  if(desc)await p.fill(memo,desc)
  if(double)await p.dblclick('#save',{delay:20})
  else await p.click('#save')
  await done(p)
}
async function fresh(browser,t){
  const ctx=await browser.newContext({locale:'id-ID',timezoneId:'Asia/Jakarta',reducedMotion:'reduce',
    serviceWorkers:'block',viewport:{width:375,height:812},acceptDownloads:true})
  t.after(()=>ctx.close())
  await ctx.route('**/*',route=>{
    const url=new URL(route.request().url())
    return url.origin===new URL(base).origin||url.origin===new URL(signin).origin?route.continue():route.abort()
  })
  await ctx.routeWebSocket('**/*',ws=>ws.close())
  ctx.setDefaultTimeout(5000)
  return ctx
}
async function home(ctx){
  const p=await ctx.newPage()
  const res=await p.goto(base)
  assert.equal(res.status(),200)
  await p.waitForSelector('#dashboard')
  return p
}
async function checkSave(p){
  const button=p.locator('#save')
  await button.scrollIntoViewIfNeeded()
  assert.ok(await button.evaluate(el=>{
    const r=el.getBoundingClientRect()
    return r.top>=0&&r.bottom<=innerHeight&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
  }),'Simpan terpotong/tertutup')
  await button.click({trial:true})
}
for(const engine of engines)test('UI '+engine.name(),async t=>{
  const browser=await launch(engine,t)
  if(!browser)return
  await t.test('smoke, navigasi dan reload',async t=>{
    const ctx=await fresh(browser,t),p=await ctx.newPage(),issues=monitor(p)
    assert.equal((await p.goto(base)).status(),200)
    await text(p,'#total','Rp0')
    for(const id of ['activity','insights','settings','dashboard']){
      await view(p,id)
      await p.locator('#'+id).waitFor()
      assert.equal(p.url(),base)
    }
    assert.equal((await p.reload()).status(),200)
    await text(p,'#total','Rp0')
    assert.deepEqual(issues,[])
  })
  await t.test('saldo, klik ganda, tanggal, CSV, edit dan hapus',async t=>{
    const ctx=await fresh(browser,t),p=await home(ctx)
    await p.click('#opening')
    await save(p,250000)
    await text(p,'#total','Rp250.000')
    await p.click('#income')
    await save(p,50000,'Saku')
    await p.click('#expense')
    assert.equal(await p.inputValue(day),today())
    await p.fill(day,'2024-02-29')
    assert.equal(await p.inputValue(day),'2024-02-29')
    await p.fill(day,today())
    await save(p,12500,'Kopi QA',true)
    await text(p,'#total','Rp287.500')
    await text(p,'#net','Rp37.500')
    await text(p,'#spent','Rp12.500')
    await text(p,'#earned','Rp50.000')
    await view(p,'activity')
    await text(p,'#count','3 transaksi')
    const coffee=p.locator('#results .row').filter({hasText:'Kopi QA'})
    assert.equal(await coffee.count(),1)
    await expect(coffee).toContainText('Rp12.500')
    await view(p,'insights')
    await expect(p.locator('#analysis')).toContainText('Rp12.500')
    await expect(p.locator('#analysis')).toContainText('Rp50.000')
    await view(p,'settings')
    const [file]=await Promise.all([p.waitForEvent('download'),p.click('#export')])
    const rows=readFileSync(await file.path(),'utf8').trim().split(/\r?\n/).slice(1)
    assert.equal(rows.length,3)
    assert.equal(rows.reduce((sum,row)=>{
      const cols=row.slice(1,-1).split('","')
      return sum+Number(cols[6])*(cols[1]==='expense'?-1:1)
    },0),287500)
    await view(p,'activity')
    await coffee.click()
    await save(p,12501)
    await p.reload()
    await text(p,'#total','Rp287.499')
    await p.locator('#rows .row').filter({hasText:'Kopi QA'}).click()
    p.once('dialog',d=>d.accept())
    await p.click('#remove')
    await done(p)
    await p.reload()
    await text(p,'#total','Rp300.000')
    await text(p,'#spent','Rp0')
    await text(p,'#net','Rp50.000')
  })
  for(const [width,height] of sizes)await t.test(width+'x'+height+' nominal panjang',async t=>{
    const ctx=await fresh(browser,t),p=await home(ctx)
    await p.setViewportSize({width,height})
    await p.click('#income')
    await save(p,999999999999,'A'.repeat(80))
    await text(p,'#total','Rp999.999.999.999')
    let overlap
    try{await layout(p,'#dashboard,#total,#net,#earned,#rows .row,#rows b')}
    catch(error){
      overlap=error
      const path='.superpowers/qa/'+engine.name()+'-'+width+'.png'
      await p.screenshot({path})
      await p.locator('#rows .row').evaluate(el=>el.scrollIntoView({block:'center'}))
      await layout(p,'#rows .row')
      t.diagnostic('Terjangkau setelah scroll · '+path)
    }
    await p.click('#expense')
    await layout(p,'#editor,#entry,#fields,#save')
    await checkSave(p)
    await p.click('#cancel')
    await view(p,'activity')
    await layout(p,'#results .row,#results b,#tabs')
    await view(p,'insights')
    await p.waitForSelector('.metrics')
    await layout(p,'.metrics,.metrics b')
    await view(p,'settings')
    await layout(p,'#wallets .row,#wallets b')
    await p.click('#add')
    await p.click('#loan')
    await checkSave(p)
    if(overlap)throw overlap
  })
  if(engine.name()!=='chromium')return
  const local=(name,fn)=>t.test(name,async t=>{
    const ctx=await fresh(browser,t)
    await fn(await home(ctx),ctx)
  })
  const invalid=async(p,selector)=>assert.ok(await p.locator(selector).evaluate(el=>!el.validity.valid&&!!el.validationMessage),selector)
  await local('input kosong, angka, tanggal, keterangan dan quick add',async p=>{
    for(const id of ['#income','#expense']){
      await p.click(id)
      await p.click('#save')
      await invalid(p,amount)
      await p.locator(amount).pressSequentially('abc@!')
      await invalid(p,amount)
      for(const n of ['0','-1','0.01','1000000000000']){
        await p.fill(amount,n)
        await p.click('#save')
        await invalid(p,amount)
      }
      await p.fill(amount,'2147483648')
      await p.fill(memo,'  ')
      await invalid(p,memo)
      await p.fill(memo,'QA')
      for(const d of ['',shift(today(),1),'1899-12-31']){
        await p.fill(day,d)
        await p.click('#save')
        await invalid(p,day)
      }
      await p.click('#cancel')
    }
    await p.click('#add')
    for(const s of ['','Kopi -1','Kopi 0.01','Kopi 30rb atau 50rb','Kopi 10k 31/02/2025']){
      await p.fill('#phrase',s)
      await p.press('#phrase','Enter')
      if(!s&&await p.locator('#phrase').evaluate(el=>!el.validity.valid))await invalid(p,'#phrase')
      else assert.ok(await p.innerText('#parseError'),'Pesan kosong untuk '+JSON.stringify(s))
    }
    await p.click('#closeActions')
    await p.reload()
    await text(p,'#total','Rp0')
    await expect(p.locator('#empty')).toBeVisible()
  })
  await local('email tidak valid, nol permintaan auth',async(p,ctx)=>{
    let requests=0
    ctx.on('request',r=>{if(r.url().includes('/auth/'))requests++})
    await p.goto(signin)
    for(const value of ['','alamat.tanpa.at','a@','a@ b']){
      await p.fill('#login input',value)
      await p.click('#login button:first-of-type')
      await invalid(p,'#login input')
    }
    assert.equal(requests,0)
  })
  await local('profil, cadangan, dompet, kategori, anggaran dan pinjaman',async p=>{
    await view(p,'settings')
    for(const id of ['wallets','categories']){
      await p.click('#'+id+' .split button')
      await p.fill('#manage [name=name]','   ')
      await p.click('#confirm')
      await invalid(p,'#manage [name=name]')
      await p.click('#back')
    }
    await p.click('#plan')
    await p.fill('[name=reserve]','-1')
    await p.fill('[name=payday]',today())
    await p.click('#confirm')
    await invalid(p,'[name=payday]')
    await invalid(p,'[name=reserve]')
    await p.click('#back')
    await p.click('#restore')
    await p.setInputFiles('[name=backup]',{name:'salah.json',mimeType:'application/json',buffer:Buffer.from('{')})
    await p.click('#confirm')
    await expect(p.locator('#manageError')).toContainText('tidak valid')
    await p.click('#back')
    await p.click('#newLoan')
    await p.fill(amount,'1000')
    await p.click('#save')
    await invalid(p,'#person')
    await p.click('#cancel')
    await p.click('#add')
    await p.click('#transfer')
    await expect(p.locator('[name=destination]')).toBeVisible()
    await p.fill(amount,'100')
    await p.click('#save')
    await invalid(p,'[name=destination]')
    await p.click('#cancel')
    await p.click('#add')
    await p.click('#receipt')
    await p.setInputFiles('#file',{name:'bukan.txt',mimeType:'text/plain',buffer:Buffer.from('QA')})
    await expect(p.locator('#problem')).toContainText('10 MB')
    await expect(p.locator('#save')).toBeDisabled()
    await p.reload()
    await text(p,'#total','Rp0')
  })
  await local('filter tanggal terbalik perlu pesan',async p=>{
    await view(p,'activity')
    await p.click('#filter summary')
    await p.fill('[name=from]','2024-03-01')
    await p.fill('[name=until]','2024-02-29')
    assert.ok(await p.evaluate(()=>!document.querySelector('#filter').checkValidity()||
      /rentang|tanggal awal|tanggal akhir/i.test(document.querySelector('#activity').innerText)),'Tidak ada validasi rentang tanggal')
    await expect(p.locator('#results')).toContainText('Tanggal akhir')
    await p.fill('[name=until]','2024-03-01')
    assert.ok(await p.locator('#filter').evaluate(el=>el.checkValidity()))
    await expect(p.locator('#results')).not.toContainText('Tanggal akhir')
  })
  await t.test('JSON lama rusak ditolak, asal tetap utuh',async t=>{
      const q=await (await fresh(browser,t)).newPage()
      await q.addInitScript(()=>localStorage.setItem('trackxie.entries.v1','{'))
      await q.goto(base)
      await q.locator('#retry').waitFor({timeout:3500})
      assert.equal(await q.evaluate(()=>localStorage.getItem('trackxie.entries.v1')),'{')
      await expect(q.locator('#dashboard')).toBeHidden()
      assert.match(await q.innerText('#status'),/rusak|format|data lama|catatan lama/i)
  })
  await local('salinan IndexedDB rusak tidak boleh dipakai menghitung',async p=>{
    await p.click('#income')
    await save(p,2000,'QA')
    // Simulate damaged storage in this isolated, synthetic device profile.
    await p.evaluate(()=>new Promise((resolve,reject)=>{
      const open=indexedDB.open('trackxie-v2')
      open.onsuccess=()=>{
        const tr=open.result.transaction('books','readwrite')
        const store=tr.objectStore('books'),key='device:local',req=store.get(key)
        req.onsuccess=()=>{
          const copy=req.result
          copy.data.entries[0].amount=-1
          store.put(copy,key)
        }
        tr.oncomplete=resolve
        tr.onabort=reject
      }
    }))
    await p.reload()
    await p.waitForSelector('#dashboard:visible,#retry:visible')
    assert.ok(await p.isHidden('#dashboard'),'Saldo dari data rusak tampil '+await p.innerText('#total'))
  })
  await local('kuota IndexedDB habis di tengah simpan',async p=>{
    await p.click('#income')
    await save(p,2000,'awal')
    await p.evaluate(()=>{IDBObjectStore.prototype.put=()=>{throw new DOMException('Simulasi','QuotaExceededError')}})
    await p.click('#expense')
    await p.fill(amount,'500')
    await p.fill(memo,'QA')
    await p.click('#save')
    await expect(p.locator('#problem')).toContainText('penyimpanan')
    await p.reload()
    await text(p,'#total','Rp2.000')
  })
  await local('5 tab menulis paralel',async(p,ctx)=>{
    const tabs=[p,...await Promise.all(Array.from({length:4},()=>home(ctx)))]
    await Promise.all(tabs.map(async(q,i)=>{
      await q.click('#expense')
      await q.fill(amount,'1000')
      await q.fill(memo,'Pengeluaran '+i)
    }))
    await Promise.all(tabs.map(q=>q.click('#save')))
    await Promise.all(tabs.map(done))
    await p.reload()
    await text(p,'#total','−Rp5.000')
    await view(p,'activity')
    await text(p,'#count','5 transaksi')
    for(let i=0;i<5;i++)await expect(p.locator('#results')).toContainText('Pengeluaran '+i)
  })
})

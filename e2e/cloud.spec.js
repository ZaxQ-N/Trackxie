import {test,expect} from '@playwright/test'
import {PGlite} from '@electric-sql/pglite'
import {readFileSync} from 'node:fs'

const origin='http://127.0.0.1:4288'
const api='https://trackxie-test.supabase.co'
const owner=crypto.randomUUID()
const session={user:{id:owner,email:'local@example.test'},access_token:'test',refresh_token:'test',expires_at:Math.floor(Date.now()/1000)+3600}
const id='sb-trackxie-test-auth-token'

test('akun, offline baca saja, balasan hilang, konflik dua perangkat dan keluar',async({browser})=>{
  test.setTimeout(60000)
  const sql=new PGlite()
  const devices=[]
  try{
    await sql.exec(`create schema auth;create table auth.users(id uuid primary key);
      insert into auth.users values ('${owner}');
      create function auth.uid() returns uuid language sql as $$select '${owner}'::uuid$$;
      create role anon;create role authenticated;create publication supabase_realtime;`)
    for(const file of ['supabase.sql','migrations/002_trackxie.sql','migrations/003_loans.sql'])await sql.exec(readFileSync(file,'utf8'))
    await sql.exec('set role authenticated')
    let fail=false,lose=true, attempts=[],otp=false,drop=false,logoutFails=false
    async function device(){
      const context=await browser.newContext({reducedMotion:'reduce'})
      devices.push(context)
      await context.routeWebSocket('**/*',()=>{})
      await context.route('https://**/*',async route=>{
        const url=new URL(route.request().url())
        if(url.origin!==api)return route.abort()
        if(url.pathname==='/auth/v1/otp'){otp=true;return route.fulfill({json:{}})}
        if(url.pathname==='/auth/v1/logout'){
          expect(url.searchParams.get('scope')).toBe('local')
          return logoutFails?route.fulfill({status:400,json:{message:'test'}}):route.fulfill({status:204})
        }
        const params=route.request().postDataJSON()
        const write=url.pathname.endsWith('/trackxie_apply')
        if(write&&fail)return route.fulfill({status:400,json:{message:"unavailable"}})
        const query=write?'select trackxie_apply($1,$2,$3,$4) as data':'select trackxie_read($1,$2) as data'
        const args=write?[params.owner_id,params.operation_id,params.expected,JSON.stringify(params.changes)]:[params.owner_id,params.known]
        const reply=(await sql.query(query,args)).rows[0].data
        if(write){
          attempts.push([params.operation_id,reply])
          if(drop)return route.abort()
          if(lose){lose=false;return route.fulfill({status:400,json:{message:'simulated interruption'}})}
        }
        return route.fulfill({contentType:'application/json',body:JSON.stringify(reply)})
      })
      const p=await context.newPage()
      await p.goto(origin)
      await expect(p.locator('#google')).toBeVisible()
      if(!otp){
        await p.fill('[name=email]',session.user.email)
        await p.click('#login button:first-of-type')
        await expect(p.locator('#loginMessage')).toContainText('Cek email')
        expect(otp).toBe(true)
      }
      await p.evaluate(([id,s])=>localStorage.setItem(id,JSON.stringify(s)),[id,session])
      await p.reload()
      await expect(p.locator('#dashboard')).toBeVisible()
      return p
    }
    const p=await device()
    await p.evaluate(()=>navigator.serviceWorker.ready.then(()=>true))
    const edit=async(page,amount)=>{
      await page.click('#opening')
      await page.fill('#entry [name=amount]',String(amount))
    }
    await edit(p,50000)
    await p.click('#save')
    await expect(p.locator('#total')).toHaveText('Rp50.000')
    expect(attempts.map(a=>a[1])).toEqual(['ok','duplicate'])
    expect(attempts[0][0]).toEqual(attempts[1][0])
    await p.context().setOffline(true)
    await p.reload()
    await expect(p.locator('#status')).toContainText('Hanya bisa membaca')
    await expect(p.locator('#total')).toHaveText('Rp50.000')
    await expect(p.locator('#opening')).toBeDisabled()
    await p.context().setOffline(false)
    await expect(p.locator('#status')).toBeEmpty()
    const second=await device()
    await edit(second,90000)
    await edit(p,60000)
    fail=true
    await p.click('#save')
    await expect(p.locator('#problem')).toContainText('belum mengonfirmasi')
    await expect(p.locator('#total')).toHaveText('Rp50.000')
    fail=false
    await p.click('#save')
    await expect(p.locator('#total')).toHaveText('Rp60.000')
    await second.click('#save')
    await expect(second.locator('#localCopy')).toContainText('Rp90.000')
    await expect(second.locator('#remoteCopy')).toContainText('Rp60.000')
    await second.click('#conflict button[value=server]')
    await expect(second.locator('#total')).toHaveText('Rp60.000')
    await edit(second,80000)
    await edit(p,70000)
    await p.click('#save')
    await expect(p.locator('#total')).toHaveText('Rp70.000')
    await second.click('#save')
    await second.click('#conflict button[value=local]')
    await expect(second.locator('#total')).toHaveText('Rp80.000')
    expect(Number((await sql.query('select amount from entries')).rows[0].amount)).toBe(80000)
    expect((await sql.query('select id from entries')).rows).toHaveLength(1)
    // A restore based on an old snapshot must not overwrite a newer server book.
    const snapshot=(await sql.query('select trackxie_read($1) as book',[owner])).rows[0].book
    const older=structuredClone(snapshot.data)
    older.entries[0].amount=10000
    await second.click('[data-view=settings]')
    await second.click('#restore')
    await second.setInputFiles('#inputs input',{name:'lama.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({owner,version:2,data:older}))})
    second.on('dialog',d=>d.accept())
    await p.click('#income')
    await p.fill('#entry [name=memo]','Bonus')
    await p.fill('#entry [name=amount]','5000')
    await p.click('#save')
    await expect(p.locator('#total')).toHaveText('Rp85.000')
    await expect(p.locator('#conflict')).toBeHidden()
    await second.click('#confirm')
    await expect(second.locator('#manageError')).toContainText('Data berubah')
    await second.click('#back')
    await expect(second.locator('#wallets')).toContainText('Rp85.000')
    // Upgrade from a cache created by a previous build with an unsent edit.
    await second.evaluate(key=>new Promise((resolve,reject)=>{
      const open=indexedDB.open('trackxie-v2')
      open.onsuccess=()=>{
        const tx=open.result.transaction('books','readwrite')
        const store=tx.objectStore('books'),read=store.get(key)
        read.onsuccess=()=>{
          const book=read.result
          const next=book.data.entries.find(e=>e.kind==='opening')
          const before={...next}
          next.amount=95000
          book.queue=[{id:crypto.randomUUID(),changes:[{table:'entries',id:next.id,before,next}]}]
          store.put(book,key)
        }
        tx.oncomplete=()=>resolve()
        tx.onabort=()=>reject(tx.error)
      }
    }),api+':'+owner)
    await second.reload()
    await expect(second.locator('#resolve')).toBeVisible()
    await expect(second.locator('#add')).toBeDisabled()
    await second.click('[data-view=settings]')
    await second.click('#logout')
    await expect(second.locator('#toast')).toContainText('Tinjau')
    await expect(second.locator('#exitDialog')).toBeHidden()
    await second.click('#resolve')
    await expect(second.locator('#resolve')).toBeHidden()
    await expect(second.locator('#add')).toBeEnabled()
    expect(Number((await sql.query('select sum(amount) total from entries')).rows[0].total)).toBe(100000)
    // Restart with a stale version. The other device changed an unrelated row.
    drop=true
    await p.click('#income')
    await p.fill('#entry [name=memo]','Sesudah restart')
    await p.fill('#entry [name=amount]','1234')
    const index=attempts.length
    await p.click('#save')
    await expect(p.locator('#status')).toContainText('belum dikonfirmasi')
    await expect(p.locator('#add')).toBeDisabled()
    await p.context().setOffline(true)
    await p.reload()
    await expect(p.locator('#status')).toContainText('belum dikonfirmasi')
    await expect(p.locator('#opening')).toBeDisabled()
    await p.click('[data-view=settings]')
    await p.click('#logout')
    await expect(p.locator('#exitDialog')).toBeHidden()
    await expect(p.locator('#toast')).toContainText('Tunggu konfirmasi')
    await p.click('[data-view=dashboard]')
    drop=false
    await p.context().setOffline(false)
    await expect(p.locator('#total')).toHaveText('Rp101.234')
    expect(attempts[index][1]).toBe('conflict')
    expect(attempts.at(-1)[1]).toBe('ok')
    expect(new Set(attempts.slice(index).map(a=>a[0])).size).toBe(1)
    expect((await sql.query("select id from entries where memo='Sesudah restart'")).rows).toHaveLength(1)
    // PostgreSQL committed before the page was killed. Never apply it twice.
    const committed=attempts.length
    drop=true
    await p.click('#expense')
    await p.fill('#entry [name=memo]','Sekali')
    await p.fill('#entry [name=amount]','1000')
    await p.click('#save')
    await expect(p.locator('#status')).toContainText('belum dikonfirmasi')
    await p.context().setOffline(true)
    await p.reload()
    await expect(p.locator('#status')).toContainText('belum dikonfirmasi')
    drop=false
    await p.context().setOffline(false)
    await expect(p.locator('#total')).toHaveText('Rp100.234')
    expect(attempts[committed][1]).toBe('ok')
    expect(attempts.at(-1)[1]).toBe('duplicate')
    expect(new Set(attempts.slice(committed).map(a=>a[0])).size).toBe(1)
    expect((await sql.query("select id from entries where memo='Sekali'")).rows).toHaveLength(1)
    await second.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')))
    await expect(second.locator('#wallets')).toContainText('Rp100.234')
    // Reopening an interrupted edit must never replace another device's edit silently.
    await second.click('[data-view=dashboard]')
    await edit(p,97000)
    await edit(second,96000)
    await second.click('#save')
    await expect(second.locator('#total')).toHaveText('Rp101.234')
    drop=true
    await p.click('#save')
    await expect(p.locator('#status')).toContainText('belum dikonfirmasi')
    await p.context().setOffline(true)
    await p.reload()
    await expect(p.locator('#status')).toContainText('belum dikonfirmasi')
    drop=false
    await p.context().setOffline(false)
    await expect(p.locator('#resolve')).toBeVisible()
    await p.click('#resolve')
    await expect(p.locator('#remoteCopy')).toContainText('Rp96.000')
    await expect(p.locator('#localCopy')).toContainText('Rp97.000')
    await p.click('#conflict button[value=server]')
    await expect(p.locator('#resolve')).toBeHidden()
    await expect(p.locator('#total')).toHaveText('Rp101.234')
    await p.click('[data-view=settings]')
    logoutFails=true
    await p.click('#logout')
    await p.click('#confirmExit')
    await expect(p.locator('#signin')).toBeVisible()
    await expect(p.locator('#loginMessage')).toContainText('Server belum mengonfirmasi')
    expect(await p.evaluate(key=>localStorage.getItem(key),id)).toBeNull()
    await expect(second.locator('#total')).toHaveText('Rp101.234')
    await expect(p.locator('body')).not.toContainText('Sesudah restart')
    const count=await p.evaluate(()=>new Promise(resolve=>{
      const open=indexedDB.open('trackxie-v2')
      open.onsuccess=()=>{
        const req=open.result.transaction('books').objectStore('books').count()
        req.onsuccess=()=>resolve(req.result)
      }
    }))
    expect(count).toBe(0)
    // Resume the same synthetic account with an empty cache after logout.
    logoutFails=false
    await p.evaluate(([key,value])=>localStorage.setItem(key,JSON.stringify(value)),[id,session])
    await p.reload()
    await expect(p.locator('#total')).toHaveText('Rp101.234')
    // A damaged snapshot may be replaced from the server only when there is no pending work.
    const cached=book=>p.evaluate(([key,book])=>new Promise((resolve,reject)=>{
      const open=indexedDB.open('trackxie-v2')
      open.onerror=()=>reject(open.error)
      open.onsuccess=()=>{
        const tx=open.result.transaction('books',book?'readwrite':'readonly')
        const store=tx.objectStore('books'),request=book?store.put(book,key):store.get(key)
        tx.oncomplete=()=>{open.result.close();resolve(request.result)}
        tx.onabort=()=>reject(tx.error)
      }
    }),[api+':'+owner,book])
    const writes=attempts.length
    const damaged=await cached()
    damaged.data.entries[0].amount=-1
    await cached(damaged)
    await p.reload()
    await expect(p.locator('#total')).toHaveText('Rp101.234')
    const pending={id:crypto.randomUUID(),changes:[],restore:false}
    await cached({...damaged,pending})
    await p.reload()
    await expect(p.locator('#status')).toContainText('rusak')
    await expect(p.locator('#dashboard')).toBeHidden()
    await p.click('#retry')
    await expect(p.locator('#status')).toContainText('rusak')
    expect((await cached()).pending).toEqual(pending)
    expect(attempts).toHaveLength(writes)
  }finally{
    for(const d of devices)await d.close()
    await sql.close()
  }
})

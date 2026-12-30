import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {PGlite} from '@electric-sql/pglite'
import {serve,base} from './local.mjs'
import {balances,validate} from '../src/finance.js'

test('100 GET, 5 worker hanya loopback',async t=>{
  assert.equal(new URL(base).hostname,'127.0.0.1')
  const close=await serve('test-v2',4367)
  t.after(close)
  const times=[],start=performance.now()
  await Promise.all(Array.from({length:5},async()=>{
    for(let i=0;i<20;i++){
      const begin=performance.now()
      const r=await fetch(base,{redirect:'error',signal:AbortSignal.timeout(5000)})
      assert.equal(r.status,200)
      assert.match(await r.text(),/<title>Trackxie/)
      times.push(performance.now()-begin)
    }
  }))
  const elapsed=performance.now()-start
  times.sort((a,b)=>a-b)
  assert.equal(times.length,100)
  t.diagnostic('loopback 100/100 p50='+times[49].toFixed(2)+'ms p95='+times[94].toFixed(2)+'ms max='+times[99].toFixed(2)+'ms '+(100000/elapsed).toFixed(1)+' req/s')
})

test('PGlite in-memory: versi bersama, retry dan 5 operasi dengan ID sama',async t=>{
  const db=new PGlite()
  t.after(()=>db.close())
  const owner=crypto.randomUUID()
  await db.exec(`create schema auth;
    create table auth.users(id uuid primary key);
    insert into auth.users values ('${owner}');
    create function auth.uid() returns uuid language sql as $$select current_setting('app.uid')::uuid$$;
    create role anon; create role authenticated; create publication supabase_realtime;`)
  for(const file of ['supabase.sql','migrations/002_trackxie.sql','migrations/003_loans.sql'])
    await db.exec(readFileSync(file,'utf8'))
  const read=async()=>(await db.query('select public.trackxie_read($1) as book',[owner])).rows[0].book
  const submit=async(op,expected)=>(await db.query('select public.trackxie_apply($1,$2,$3,$4) as result',
    [owner,op.id,expected,JSON.stringify(op.changes)])).rows[0].result
  await db.exec('set role anon')
  await assert.rejects(read(),{code:'42501'})
  await assert.rejects(submit({id:crypto.randomUUID(),changes:[]},0),{code:'42501'})
  await db.exec(`reset role; set role authenticated; set app.uid='${owner}'`)
  const initial=await read()
  const ops=Array.from({length:5},(_,i)=>{
    const id=crypto.randomUUID(),next={id,kind:'expense',day:'2024-02-29',amount:1000,memo:'QA '+i,
      wallet:initial.data.wallets[0].id,fee:0,destination:null,category:null,stamp:i}
    return {id:crypto.randomUUID(),changes:[{table:'entries',id,next}]}
  })
  const replies=await Promise.all(ops.map(op=>submit(op,initial.version)))
  assert.equal(replies.filter(x=>x==='ok').length,1)
  assert.equal(replies.filter(x=>x==='conflict').length,4)
  for(const [i,r] of replies.entries())if(r==='conflict')assert.equal(await submit(ops[i],(await read()).version),'ok')
  const retries=await Promise.all(Array.from({length:5},()=>submit(ops[0],initial.version)))
  assert.deepEqual(retries,Array(5).fill('duplicate'))
  const final=await read()
  assert.equal(final.version,initial.version+5)
  assert.equal(final.data.entries.length,5)
  assert.equal(balances(validate(final.data)).total,-5000n)
  t.diagnostic('PGlite satu koneksi, 1 ok + 4 conflict, 4 retry ok, 5 duplicate, saldo -5000')
})

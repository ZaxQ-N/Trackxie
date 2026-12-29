import {PGlite} from '@electric-sql/pglite'
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {balances,validate} from '../src/finance.js'

test('V1 to V2, ownership, atomic rollback, revision and idempotency',async t=>{
 const db=new PGlite()
 t.after(()=>db.close())
 const a=crypto.randomUUID(), b=crypto.randomUUID()
 await db.exec(`create schema auth;
 create table auth.users(id uuid primary key);
 insert into auth.users values ('${a}'),('${b}');
 create function auth.uid() returns uuid language sql as $$select current_setting('app.uid')::uuid$$;
 create role anon; create role authenticated; create publication supabase_realtime;`)
 await db.exec(readFileSync('supabase.sql','utf8'))
 const id=crypto.randomUUID()
 await db.query("insert into public.entries(user_id,id,kind,amount,day,memo) values ($1,$2,'opening',50000,'2024-01-01','awal')",[a,id])
 const upgrade=readFileSync('migrations/002_trackxie.sql','utf8')
 const rollback=readFileSync('migrations/002_rollback.sql','utf8')
 await db.exec(upgrade)
 await db.exec(rollback)
 assert.equal((await db.query('select id from public.entries')).rows[0].id,id)
 await db.exec(upgrade)
 await db.exec(readFileSync('migrations/003_loans.sql','utf8'))
 await db.exec(`set role authenticated; set app.uid='${a}'`)
 const read=async user=>(await db.query('select public.trackxie_read($1) as x',[user])).rows[0].x
 const apply=async (changes,version=0,op=crypto.randomUUID())=>(await db.query('select public.trackxie_apply($1,$2,$3,$4) as x',[a,op,version,JSON.stringify(changes)])).rows[0].x
 const {data}=await read(a)
 const opening=data.entries[0]
 assert.equal(opening.id,id)
 assert.equal(opening.amount,50000)
 const wallet={...data.wallets[0],main:false,name:'BNI',kind:'Bank',icon:'bni',id:crypto.randomUUID()}
 const change=[{table:'wallets',id:wallet.id,next:wallet}]
 const transfer={...opening,id:crypto.randomUUID(),kind:'transfer',amount:4000,fee:500,destination:opening.wallet}
 change.push({table:'entries',id:transfer.id,next:transfer})
 await assert.rejects(apply(change),{code:'23514'})
 assert.equal((await read(a)).data.wallets.length,1)
 transfer.destination=wallet.id
 const op=crypto.randomUUID()
 assert.equal(await apply(change,0,op),'ok')
 assert.equal(await apply(change,0,op),'duplicate')
 assert.equal(await apply(change),'conflict')
 assert.equal((await read(a)).data.entries.length,2)
 await assert.rejects(apply([{table:'goals',id:crypto.randomUUID(),next:{}}],1),/invalid/)
 assert.equal((await read(a)).data.goals,undefined)
 const plan=crypto.randomUUID()
 assert.equal(await apply([{table:'budgets',id:plan,next:{period:'week',payday:'2025-01-08',include_income:false,reserve:500}}],1),'ok')
 const loaded=validate((await read(a)).data)
 assert.equal(loaded.wallets.find(w=>w.id===wallet.id).icon,'bni')
 assert.equal(balances(loaded).free,49000n)
 assert.equal((await db.query('select public.trackxie_read($1,2) as x',[a])).rows[0].x,null)
 await db.exec(`set app.uid='${b}'`)
 assert.equal((await read(b)).data.entries.length,0)
 await assert.rejects(read(a),/unauthorized/)
 await assert.rejects(apply(change),/unauthorized/)
 const writeAsB=changes=>db.query('select public.trackxie_apply($1,$2,0,$3)',[b,crypto.randomUUID(),JSON.stringify(changes)])
 await assert.rejects(writeAsB([{table:'entries',id,next:{...opening,amount:99999}}]),/invalid/)
 await assert.rejects(writeAsB([{table:'entries',id:crypto.randomUUID(),next:{...opening,wallet:wallet.id}}]),{code:'23503'})
 await writeAsB([{table:'entries',id,next:null}])
 await assert.rejects(db.query('delete from public.entries'),{code:'42501'})
 assert.equal((await db.query('select * from public.entries')).rows.length,0)
 await db.exec(`set app.uid='${a}'`)
 assert.equal((await read(a)).data.entries.find(e=>e.id===id).amount,50000)
 await db.exec('reset role;set role anon')
 await assert.rejects(read(a),{code:'42501'})
 await db.exec('reset role')
 await assert.rejects(db.exec(rollback),/V2 writes detected/)
 await db.exec('rollback')
 assert.equal((await db.query('select id from public.entries')).rows.length,2)
 await db.exec(`set role authenticated; set app.uid='${a}'`)
 const save=row=>({table:'entries',id:row.id,next:row})
 const loan={...opening,id:crypto.randomUUID(),kind:'borrow',historical:false,due:null,person:'Budi'}
 const pay={...opening,id:crypto.randomUUID(),kind:'repay',amount:30000,loan_id:loan.id}
 assert.equal(await apply([save(loan),save(pay)],2),'ok')
 const partial=validate((await read(a)).data)
 assert.equal(balances(partial).total,69500n)
 assert.equal(balances(partial).free,49000n)
 await assert.rejects(apply([save({...pay,id:crypto.randomUUID()})],3),/invalid_loan/)
 await assert.rejects(apply([save({...pay,kind:'collect'})],3),/invalid_loan/)
 await assert.rejects(apply([{table:'entries',id:loan.id,next:null}],3),/invalid_loan/)
 assert.equal((await read(a)).version,3)
 assert.equal(await apply([save({...pay,amount:50000})],3),'ok')
 assert.equal(balances(validate((await read(a)).data)).total,49500n)
 await db.exec(`set app.uid='${b}'`)
 await assert.rejects(db.query('select public.trackxie_apply($1,$2,1,$3)',[b,crypto.randomUUID(),JSON.stringify([save({...pay,id:crypto.randomUUID()})])]),/invalid_loan/)
})

import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,existsSync,readdirSync} from 'node:fs'
import {today,validDate,summary} from '../src/ledger.js'
import {maximum,localData,validate,balances,daily,quick,nextMonth,loanBook,filterEntries} from '../src/finance.js'
import {insights} from '../src/insights.js'
import {csv,change,apply,backup,restore} from '../src/changes.js'

const d='2024-02-29',id=()=>crypto.randomUUID()
const entry=(kind,amount,day=d)=>({id:id(),memo:'QA',kind,amount,day})
const example=(kind,amount)=>localData([entry(kind,amount)])
test('Batas rupiah, validasi kategori, wallet, backup, tanpa mutasi',()=>{
  assert.equal(maximum,999999999999)
  for(const kind of ['income','expense','opening']){
    for(const n of [1,2147483647,2147483648,5000000000,maximum])validate(example(kind,n))
    for(const n of [-1,0.01,0.1+0.2,'abc','!',null,maximum+1,Infinity,NaN])
      assert.throws(()=>validate(example(kind,n)))
    if(kind==='opening')validate(example(kind,0))
    else assert.throws(()=>validate(example(kind,0)))
  }
  const data=example('expense',1),original=backup(data,'a'),r=data.entries[0]
  for(const fields of [{wallet:id()},{category:id()},{category:data.categories.at(-1).id},{memo:''},{day:'2023-02-29'}]){
    assert.throws(()=>apply(data,[change('entries',{...r,...fields},r)]))
    assert.equal(backup(data,'a'),original)
  }
  assert.throws(()=>restore(data,JSON.parse(original),'b'))
  assert.throws(()=>JSON.parse('{'))
  assert.equal(quick('Kopi 0,01k',data).amount,10)
  assert.equal(quick('Buku 1,01jt',data).amount,1010000)
  for(const v of ['0','-1','0.01','1000000000000','5k atau 10k'])assert.throws(()=>quick('Kopi '+v,data))
})
test('Batas kalender, WIB dan periode laporan',()=>{
  assert.equal(nextMonth('2023-01-31'),'2023-02-28')
  assert.equal(nextMonth('2024-01-31'),d)
  assert.equal(nextMonth('2024-12-31'),'2025-01-31')
  assert.equal(validDate('2024-02-30'),false)
  assert.equal(today(new Date('2024-12-31T16:59:59.999Z')),'2024-12-31')
  assert.equal(today(new Date('2024-12-31T17:00:00.000Z')),'2025-01-01')
  const book=localData([entry('expense',35,'2024-12-31'),entry('expense',7,'2025-01-01')])
  for(const period of ['year','month','week'])
    assert.equal(insights(book,period,'2025-01-01').expense,period==='week'?42n:7n)
})
test('Batas saldo, budget tepat, lebih Rp1, pembulatan turun',()=>{
  for(const [start,spent,budget,left] of [[100,100,100,0],[100,101,100,-1],[301,101,100,-1],[301,100,100,0],[301,79,100,21],[301,80,100,20]]){
    const book=localData([entry('opening',start),entry('expense',spent)])
    book.budgets=[{id:id(),period:'custom',payday:start===100?'2024-03-01':'2024-03-03',reserve:0,include_income:false}]
    const result=daily(validate(book),d)
    assert.equal(balances(book).total,BigInt(start-spent))
    assert.equal(result.budget,BigInt(budget))
    assert.equal(result.left,BigInt(left))
    assert.equal(result.state,spent>start?'Dana tidak mencukupi':left<0?'Melebihi batas':spent>=80?'Mendekati batas':'Normal')
    assert.deepEqual(daily(book,book.budgets[0].payday),{ended:true})
  }
})
test('Cicilan sampai sisa Rp1, pelunasan dan kelebihan',()=>{
  const book=example('borrow',10000)
  const loan=Object.assign(book.entries[0],{person:'QA',due:null,historical:false})
  for(const amount of [3333,3333,3333,1]){
    const payment={...example('repay',amount).entries[0],loan_id:loan.id}
    book.entries.push(payment)
    const left=loanBook(validate(book).entries,d).get(loan.id).left
    assert.equal(BigInt(left),balances(book).total)
    assert.equal(balances(book).free,0n)
    assert.equal(insights(book,'month',d).expense,0n)
  }
  assert.equal(loanBook(book.entries,d).get(loan.id).left,0)
  book.entries.push({...book.entries.at(-1),id:id()})
  assert.throws(()=>validate(book),/melebihi/)
})
test('Kosong, satu, 10.000 transaksi, agregat di atas Number.MAX_SAFE_INTEGER',()=>{
  for(const count of [0,1,10000,11000]){
    const book=localData(Array.from({length:count},(_,i)=>entry(i%10===0?'income':'expense',maximum)))
    const category=book.categories[0].id
    for(const r of book.entries)if(r.kind==='expense')r.category=category
    const totals=summary(validate(book).entries,'2024-02')
    const s=insights(book,'month',d)
    const income=BigInt(Math.ceil(count/10))*BigInt(maximum)
    const expense=BigInt(count)*BigInt(maximum)-income
    assert.equal(s.income,income)
    assert.equal(s.expense,expense)
    assert.equal(s.average,expense/29n)
    assert.equal(s.bars.reduce((n,x)=>n+x,0n),expense)
    assert.equal(totals.total,income-expense)
    assert.equal(totals.net,balances(book).total)
    assert.equal(totals.expense,s.expense)
    assert.deepEqual(s.distribution,expense?[[category,expense]]:[])
    assert.equal(filterEntries(book.entries,{category}).length,Math.floor(count/10)*9)
    assert.equal(csv(book).trimEnd().split('\r\n').length,count+1)
  }
})
test('Perbandingan periode setara sesuai README, Februari 28 hari vs Maret 31 hari',()=>{
  const rows=[]
  for(const [month,length] of [['02',28],['03',31]])
    for(let n=1;n<=length;n++)rows.push(entry('expense',10000,'2025-'+month+'-'+String(n).padStart(2,'0')))
  const s=insights(localData(rows),'month','2025-03-31')
  assert.equal(s.expense,310000n)
  assert.equal(s.before,280000n)
  assert.doesNotMatch(s.message,/naik|turun/)
  const book=localData(rows)
  for(const r of book.entries)r.category=book.categories[0].id
  book.entries.at(-1).amount=999999
  assert.match(insights(book,'month','2025-03-31').message,/Makanan sama/)
})
test('Perbandingan setara dan pembulatan persentase kategori satu desimal',()=>{
  const book=localData([entry('expense',30000,'2024-01-01'),entry('expense',50000,'2024-02-01')])
  for(const r of book.entries)r.category=book.categories[0].id
  const s=insights(book,'month','2024-02-01')
  assert.equal(s.before,30000n)
  assert.equal(s.expense,50000n)
  assert.match(s.message,/Makanan naik 66,7%/)
  book.entries[1].amount=10000
  assert.match(insights(book,'month','2024-02-01').message,/Makanan turun 66,7%/)
})
test('Pola kredensial privat di build lokal, tanpa mencetak nilainya',t=>{
  const findings=[]
  for(const dir of ['.superpowers/test-v2','.superpowers/test-sync','.superpowers/qa/online','dist','dist-v2','dist-pwa','.superpowers/polish-online']){
    if(!existsSync(dir)&&!dir.startsWith('.superpowers/test-'))continue
    const files=readdirSync(dir,{recursive:true}).filter(f=>/\.(?:js|css|html|map|json|webmanifest)$|(^|[\\/])\.env/.test(f))
    assert.ok(files.length)
    t.diagnostic(dir+' · '+files.length+' file')
    for(const file of files){
      const text=readFileSync(dir+'/'+file,'utf8')
      if(/(^|[\\/])\.env/.test(file)||/sb_secret_[\w-]{12,}|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY|GOCSPX-[\w-]{10,}|github_pat_\w{20,}|gh[pousr]_\w{30,}|postgres(?:ql)?:\/\/[^/\s:]+:[^/\s]+@/.test(text))findings.push(file)
      for(const m of text.matchAll(/eyJ[\w-]+\.([\w-]+)\.[\w-]+/g)){
        if(Buffer.from(m[1],'base64url').toString().includes('service_role'))findings.push(file)
      }
    }
  }
  assert.deepEqual(findings,[])
})

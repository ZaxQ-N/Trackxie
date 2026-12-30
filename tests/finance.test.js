import test from 'node:test'
import assert from 'node:assert/strict'
import {balances,daily,localData,filterEntries,quick,validate,nextMonth} from '../src/finance.js'
import {summary,today} from '../src/ledger.js'
import {insights} from '../src/insights.js'
import {change,apply,restore,backup,csv} from '../src/changes.js'
import {spokenPhrase} from '../src/voice.js'
import {receiptDetails} from '../src/receipts.js'

const day='2025-01-02'
const uid=()=>crypto.randomUUID()
const entry=(kind,amount,extra={})=>({id:uid(),kind,amount,memo:'Tes',day,...extra})
function example(){
  const data=localData([entry('opening',200000,{day:'2025-01-01'})])
  const cash=data.wallets[0]
  for(const [name,kind] of [['GoPay','E-Wallet'],['BCA','Bank'],['Bank Kampus','Bank']]){
    data.wallets.push({...cash,id:uid(),name,kind,main:false})
  }
  return validate(data)
}
const add=(data,kind,amount,extra={})=>change('entries',{...data.entries[0],...entry(kind,amount),category:null,destination:null,fee:0,...extra})

test('Top up memindahkan saldo bersih, hanya admin masuk anggaran dan statistik',()=>{
  const book=example(),[cash,gopay,bca]=book.wallets
  const input='TopUp Gopay sebesar 100k menggunakan tunai'
  const parsed=quick(input,book,day)
  assert.deepEqual(quick(input+'.',book,day),parsed)
  assert.deepEqual(parsed,{kind:'transfer',wallet:cash.id,destination:gopay.id,amount:100000,fee:0,category:null,day,memo:'Top up GoPay'})
  const expected={...parsed,amount:98000,fee:2000}
  for(const text of [input+' admin 2k','isi saldo go pay Rp100.000, biaya admin Rp2.000 dari cash',
    spokenPhrase('top up gopay seratus ribu pakai tunai admin dua ribu')]){
    assert.deepEqual(quick(text,book,day),expected,text)
  }
  assert.equal(quick('top-up GoPay 100rb via BCA',book,day).wallet,bca.id)
  assert.equal(quick('Topup game 100k pakai GoPay',book,day).kind,'expense')
  assert.equal(quick('Topup GoPay buat teman 100k',book,day).kind,'expense')
  const row=add(book,'transfer',expected.amount,expected)
  const updated=apply(book,[row])
  const sums=balances(updated)
  assert.equal(sums.wallets.get(cash.id),100000n)
  assert.equal(sums.wallets.get(gopay.id),98000n)
  assert.equal(sums.total,198000n)
  assert.deepEqual(insights(updated,'month',day).distribution,[['fee',2000n]])
  updated.budgets=[{payday:'2025-01-10',reserve:0}]
  assert.equal(daily(updated,day).spent,2000n)
  const receipt=receiptDetails('Top Up GoPay\nTotal Rp100.000\nBiaya admin Rp2.000\nMetode pembayaran: Tunai')
  assert.deepEqual([receipt.memo,receipt.amount,receipt.fee,receipt.provider],['Top up GoPay',100000,2000,'tunai'])
})

test('Top up ambigu, dompet sama dan biaya berlebih ditolak',()=>{
  const book=example()
  for(const text of ['top up GoPay 100k dari GoPay','isi saldo GoPay 10rb admin 10rb','topup gopay 100k admin 101k',
    'topup gopay admin 2k','topup gopay 100k admin -1','topup gopay 100k admin 2k admin 3k',
    'topup gopay 10k 20k','topup gopay 100k via ovo','topup gopay 100k via BCA tunai']){
    assert.throws(()=>quick(text,book,day),undefined,text)
  }
  book.wallets[1].archived=true
  assert.throws(()=>quick('topup gopay 100k',book,day),/tujuan/)
})

test('transfer, biaya, edit dan hapus memakai satu saldo',()=>{
  const data=example(),[a,b]=data.wallets
  const c=add(data,'transfer',100000,{fee:1000,destination:b.id})
  const moved=apply(data,[c])
  const sums=balances(moved)
  assert.equal(sums.wallets.get(a.id),99000n)
  assert.equal(sums.wallets.get(b.id),100000n)
  assert.equal(sums.total,199000n)
  const s=summary(moved.entries,'2025-01')
  assert.deepEqual([s.total,s.expense,s.income],[199000n,1000n,0n])
  const edit={...c.next,amount:30000,fee:0}
  const edited=apply(moved,[change('entries',edit,c.next)])
  assert.equal(balances(edited).total,200000n)
  assert.throws(()=>apply(edited,[change('entries',null,c.next)]),/berubah/)
  assert.deepEqual(apply(edited,[change('entries',null,edit)]),data)
  assert.throws(()=>apply(data,[add(data,'transfer',3000,{destination:a.id})]),/berbeda/)
  assert.throws(()=>apply(data,[add(data,'opening',3000)]),/saldo awal/)
  assert.throws(()=>apply(data,[add(data,'expense',0.1)]))
})

test('tanggal WIB, hari terakhir, dana cadangan, pemasukan dan kelebihan harian',()=>{
  assert.equal(today(new Date('2025-01-01T17:00:00Z')),day)
  assert.equal(nextMonth('2024-01-31'),'2024-02-29')
  const data=example()
  const plan={id:uid(),period:'custom',payday:'2025-01-06',include_income:false,reserve:80000}
  const book=apply(data,[change('budgets',plan),add(data,'expense',24000),
    add(data,'income',20000),add(data,'transfer',10000,{fee:1000,destination:data.wallets[1].id})])
  assert.deepEqual(daily(book,day),{budget:30000n,count:4,left:5000n,spent:25000n,state:'Mendekati batas',percent:83})
  assert.equal(balances(book).total,195000n)
  assert.equal(balances(book).free,115000n)
  assert.equal(daily(apply(book,[add(book,'expense',6000)]),day).state,'Melebihi batas')
  assert.equal(daily(book,plan.payday).ended,true)
  assert.equal(daily(book,'2025-01-05').budget,115000n)
  const revised=apply(book,[change('budgets',{...plan,include_income:true},plan)])
  assert.equal(daily(revised,day).budget,35000n)
  const over=daily(apply(book,[add(book,'expense',300000)]),day)
  assert.equal(over.left,-295000n)
  assert.equal(over.state,'Dana tidak mencukupi')
  const next=daily(apply(book,[add(book,'expense',300000)]),'2025-01-03')
  assert.equal(next.budget,0n)
  assert.equal(next.state,'Dana tidak mencukupi')
  const old=JSON.parse(backup(apply(book,[add(book,'expense',300000)]),'a'))
  assert.equal('goals' in old.data,false)
  Object.assign(old.data,{goals:[{id:uid()}],allocations:[{amount:100000}]})
  const recovered=apply(data,restore(data,old,'a'))
  assert.equal(balances(recovered).free,-185000n)
  assert.equal('allocations' in recovered,false)
})

test('Quick Add mengenali contoh, tanggal dan nominal ambigu',()=>{
  const data=example()
  for(const [phrase,memo,amount,wallet,category,kind='expense'] of [
    ['Bensin 30k gopay','Bensin',30000,1,'Transportasi'],
    ['Seblak 15rb cash','Seblak',15000,0,'Makanan'],
    ['Kopi GoPay 15k','Kopi',15000,1,'Makanan'],
    ['Kopi 15k pakai GoPay','Kopi',15000,1,'Makanan'],
    ['Beli 2 roti 12rb','Beli 2 roti',12000,0,'Makanan'],
    ['Dikasih mama 500k','Dikasih mama',500000,0,'Uang saku','income'],
    ['Kopi 12.5k','Kopi',12500,0,'Makanan'],
    ['Uang saku 500k bca','Uang saku',500000,2,'Uang saku','income'],
    ['Makan 25.000','Makan',25000,0,'Makanan'],
    ['Pulsa 20 ribu','Pulsa',20000,0,'Pulsa'],
    ['Gaji 2,5 JT Bank Kampus','Gaji',2500000,3,'Gaji','income'],
    ['bonus 1 juta','bonus',1000000,0,'Gaji','income'],
    ['Kopi Rp12.000,00','Kopi',12000,0,'Makanan']
  ]){
    assert.deepEqual(quick(phrase,data,day),{memo,amount,wallet:data.wallets[wallet].id,category:data.categories.find(c=>c.name===category).id,kind,day})
  }
  assert.equal(quick('Kopi 12rB kemarin',data,day).day,'2025-01-01')
  assert.equal(quick('Buku 20k 1/4/2025',data).day,'2025-04-01')
  assert.equal(quick('Kopi 12k ovo',data).wallet,'')
  assert.equal(quick('kemarin beli 2 kopi total 30k bni',data,day).wallet,'')
  for(const phrase of ['Roti 10 atau 20k','BCA GoPay 5rb','Roti 2 x 12rb','Nasi 10k 20k','Kopi','Jajan 10.25','kopi 0','Kopi -50k','Teh 2.500k','Buku 1-2k'])assert.throws(()=>quick(phrase,data))
})

test('statistik, kategori, periode pembanding dan filter gabungan',()=>{
  const data=example(),category=data.categories[0].id
  const book=apply(data,[add(data,'expense',10000,{day:'2024-12-01',category}),
    add(data,'expense',5000,{day:'2024-12-31'}),add(data,'gopay',12400,{category,memo:'Es Kopi'}),
    add(data,'income',50000)])
  const s=insights(book,'month',day)
  assert.equal(s.before,10000n)
  assert.equal(s.income,50000n)
  assert.deepEqual(s.bars,[0n,12400n])
  assert.deepEqual(s.distribution,[[category,12400n]])
  assert.equal(s.average,6200n)
  assert.match(s.message,/Makanan naik 24%/)
  assert.equal(insights(data,'month',day).message,'')
  assert.equal(insights(book,'year',day).expense,12400n)
  assert.equal(insights(book,'week',day).expense,17400n)
  assert.deepEqual(filterEntries(book.entries,{search:'kopi',from:day,until:day,kind:'expense',category,wallet:data.wallets[0].id,sort:'low'}).map(e=>e.amount),[12400])
  assert.deepEqual(filterEntries(book.entries,{kind:'expense',sort:'high'}).map(e=>e.amount),[12400,10000,5000])
})

test('cadangan dibatasi pemilik, data cacat ditolak, CSV aman dari rumus',()=>{
  const data=example(),book=apply(data,[add(data,'income',40000,{memo:'=1+2'})])
  const copy=JSON.parse(backup(book,'a'))
  assert.deepEqual(apply(data,restore(data,copy,'a')),book)
  assert.match(csv(book),/"'=1\+2"/)
  assert.throws(()=>restore(data,copy,'b'))
  copy.data.entries[0].wallet=uid()
  assert.throws(()=>restore(data,copy,'a'))
})

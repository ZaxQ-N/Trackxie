import test from 'node:test'
import assert from 'node:assert/strict'
import {localData,balances,daily,quick,loanBook,filterEntries} from '../src/finance.js'
import {summary} from '../src/ledger.js'
import {insights} from '../src/insights.js'
import {apply,change,restore,backup} from '../src/changes.js'

const id=()=>crypto.randomUUID()
const day='2025-02-01'
const data=localData([{id:id(),kind:'opening',day,memo:'Awal',amount:120000}])
data.budgets.push({id:id(),payday:'2025-02-06',period:'custom',reserve:20000,include_income:true})
const add=row=>change('entries',row)
const loan={...data.entries[0],kind:'borrow',person:'Budi',due:'2025-02-02',historical:false,id:id(),amount:100000}
const payment={...data.entries[0],kind:'repay',loan_id:loan.id,id:id(),amount:30000}

test('saldo berubah, anggaran dan laporan bebas dari seluruh arus pinjaman',()=>{
  for(const kind of ['borrow','lend']){
    for(const historical of [false,true]){
      const parent={...loan,kind,historical}
      const part={...payment,kind:kind==='borrow'?'repay':'collect'}
      const opened=apply(data,[add(parent)])
      const partial=apply(opened,[add(part)])
      const edited=apply(partial,[change('entries',{...part,amount:100000},part)])
      const sign=kind==='borrow'?1n:-1n
      const start=120000n+(historical?0n:sign*100000n)
      for(const [book,total] of [[opened,start],[partial,start-sign*30000n],[edited,start-sign*100000n]]){
        assert.equal(balances(book).wallets.get(loan.wallet),total)
        assert.equal(summary(book.entries,'2025-02').total,total)
        assert.deepEqual(insights(book,'month',day),insights(data,'month',day))
        for(const when of [day,'2025-02-03'])assert.deepEqual(daily(book,when),daily(data,when))
      }
      assert.equal(loanBook(partial.entries,day).get(loan.id).status,'Dicicil')
      assert.equal(loanBook(partial.entries,'2025-02-03').get(loan.id).status,'Terlambat')
      assert.equal(loanBook(edited.entries,day).get(loan.id).status,'Lunas')
      assert.deepEqual(apply(data,restore(data,JSON.parse(backup(partial,'u')),'u')),partial)
      assert.deepEqual(apply(partial,[change('entries',null,part)]),opened)
      assert.equal(filterEntries(partial.entries,{kind,search:'budi'}).length,2)
    }
  }
})

test('tolak cicilan berlebih, tanggal salah dan relasi putus',()=>{
  const partial=apply(data,[add(loan),add(payment)])
  assert.throws(()=>apply(partial,[add({...payment,id:id(),amount:70001})]),/melebihi/)
  assert.throws(()=>apply(partial,[change('entries',null,loan)]),/Pinjaman/)
  assert.throws(()=>apply(partial,[change('entries',{...loan,amount:10000},loan)]),/melebihi/)
  assert.throws(()=>apply(partial,[change('entries',{...payment,day:'2025-01-31'},payment)]),/mendahului/)
})

test('Catat cepat membedakan arah pinjaman dan pembayaran',()=>{
  for(const [phrase,kind,person] of [['pinjem budi','borrow','budi'],['minjem duit ke raka','borrow','raka'],
    ['pinjemin andi','lend','andi'],['bayar utang budi','repay','budi'],['andi balikin duit','collect','andi']]){
    const r=quick(phrase+' 50rb',data)
    assert.deepEqual([r.kind,r.person,r.amount],[kind,person,50000])
  }
})

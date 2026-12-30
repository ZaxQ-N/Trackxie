import test from 'node:test'
import assert from 'node:assert/strict'
import {quick,localData} from '../src/finance.js'
import {spokenPhrase} from '../src/voice.js'
import {insights,percentage} from '../src/insights.js'

test('Nominal lisan Indonesia masuk ke parser yang sama dengan teks',()=>{
  const data=localData()
  const parse=text=>quick(spokenPhrase(text),data,'2026-01-01')
  for(const [phrase,amount] of [
    ['lima belas ribu rupiah.',15000],['dua puluh lima ribu',25000],['seratus sebelas ribu',111000],
    ['seribu',1000],['dua juta lima ratus ribu',2500000],['12 ribu lima ratus',12500],
    ['Rp15.000',15000],['12,5 ribu',12500],['sembilan ratus sembilan puluh sembilan',999]
  ])assert.equal(parse('Kopi '+phrase).amount,amount,phrase)
  assert.deepEqual(parse('Seblak lima belas ribu tunai kemarin.'),quick('Seblak 15rb cash kemarin',data,'2026-01-01'))
  for(const text of ['nol','minus 15 ribu','lima atau tujuh ribu','lima belas ribu dua puluh ribu','satu setengah juta','15 ribu 20 ribu','dua tiga','dua koma lima juta','dua juta juta']){
    assert.throws(()=>parse('Kopi '+text),undefined,text)
  }
})

test('Tren bulanan membandingkan tanggal setara dan memasukkan biaya saja',()=>{
  const data=localData([
    {day:'2024-02-29',kind:'income',amount:300},
    {day:'2024-02-01',kind:'expense',amount:60},
    {day:'2024-03-01',kind:'income',amount:200},
    {day:'2024-03-29',kind:'expense',amount:80},
    {day:'2024-03-30',kind:'income',amount:500},
    {day:'2024-03-31',kind:'borrow',amount:600}
  ])
  data.entries.push({day:'2024-03-29',kind:'transfer',amount:2000,fee:10})
  const s=insights(data,'month','2024-03-31')
  assert.equal(s.incomeChange,-33.3)
  assert.equal(s.expenseChange,50)
  assert.equal(s.incomeBars[29],500n)
  assert.equal(s.bars[28],90n)
  assert.equal(s.income,700n)
  assert.equal(s.expense,90n)
  assert.equal(percentage(s.distribution[0][1],s.expense),88.9)
  assert.equal(insights(data,'month','2024-03-01').incomeChange,null)
  assert.equal(insights(data,'month','2024-04-01').incomeChange,-100)
  assert.equal(insights(localData(),'month','2024-01-01').expenseChange,null)
})

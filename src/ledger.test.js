import test from 'node:test'
import assert from 'node:assert/strict'
import {parseReceipt, summary, validEntry, today} from './ledger.js'

test('saldo lintas bulan, saldo awal dan dua jenis pengeluaran',()=>{
  const data=[['opening',500,1],['income',50,1],['income',100,2],['expense',25,2],['gopay',90,2]]
    .map(([kind,amount,m])=>({kind,amount,day:'2026-0'+m+'-20',memo:'Tes'}))
  assert.ok(data.every(validEntry))
  assert.deepEqual(summary(data,'2026-02'),{total:535n,income:100n,expense:115n,net:-15n,percent:100})
  assert.equal(summary(data,'2026-01').net,50n)
  assert.equal(summary(data,'2026-03').percent,0)
  assert.equal(summary(data.slice(-1),'2026-02').percent,100)
  for(const local of ['2026-01-01T00:59:59+08:00','2026-01-01T01:59:59+09:00'])
    assert.equal(today(new Date(local)),'2025-12-31')
  assert.equal(today(new Date('2026-01-01T00:00:00+07:00')),'2026-01-01')
  for(const change of [{amount:-20},{amount:0.5},{kind:'other'},{day:'2026-02-30'},{memo:' '}])
    assert.ok(!validEntry({...data[1],...change}))
})
test('bukti lokal, tanggal tidak valid, saldo dan biaya',()=>{
  assert.deepEqual(parseReceipt('Bayar ke Kantin\n7 Desember 2026\nBiaya Rp1.000\nTotal pembayaran\nRp 12.500,00\nSaldo Rp100.000'),
    {amount:12500,day:'2026-12-07',memo:'Kantin'})
  assert.deepEqual(parseReceipt('Saldo Rp10.000\n31/02/2026'),{amount:'',day:'',memo:''})
  assert.equal(parseReceipt('12/01/2025 Rp25,000').amount,25000)
})

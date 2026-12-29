import test from 'node:test'
import assert from 'node:assert/strict'
import {receiptDetails,receiptWallet} from '../src/receipts.js'

test('struk, QRIS, bank, e-wallet dan marketplace',()=>{
  for(const [text,amount,date,label,provider] of [
    ['GoPay\nBayar ke Seblak Teh Rina\n25 Desember 2025\nSubtotal Rp20.000\nDiskon Rp5.000\nBiaya layanan Rp1.000\nTotal pembayaran Rp16.000',16000,'2025-12-25','Makanan','gopay'],
    ['TOKO\n17/12/25 14:02\nSabun 13.000\nTOTAL 13.000\nTUNAI 20.000\nKEMBALI 7.000',13000,'2025-12-17','Belanja','tunai'],
    ['Pembayaran QRIS\nMerchant: Kopi Senja\n2026-01-04 13:25\nTotal bayar IDR 18,500.00\nSumber dana: BNI',18500,'2026-01-04','Makanan','bni'],
    ['BCA\nTransfer Berhasil\nNominal Transfer Rp50.000\nBiaya Admin Rp2.500\nTanggal transaksi 01/05/2025\nNo. Referensi 9988223344',52500,'2025-05-01','','bca'],
    ['ShopeePay\nTotal produk Rp70.000\nBuku tulis\nGrand Total\nRp65.000\nCashback Rp2.000\n11 Aug 2025',65000,'2025-08-11','Pendidikan','shopeepay'],
    ['OVO\nKategori: Transportasi\nTanggal 1 Mei 2025\nJumlah dibayar 25000\nSaldo Rp888.000',25000,'2025-05-01','Transportasi','ovo']
  ]){
    const r=receiptDetails(text)
    assert.deepEqual([r.amount,r.day,r.category,r.provider],[amount,date,label,provider],text)
  }
  assert.equal(receiptWallet([{id:'a',name:'Kampus',icon:'bni'}],'bni'),'a')
})

test('hindari menebak data gagal dan ambigu',()=>{
  for(const status of ['Transaksi gagal','Pending','Dibatalkan','Belum dibayar']){
    assert.equal(receiptDetails(status+'\nTotal Rp20.000').blocked,true)
  }
  assert.equal(receiptDetails('Saldo Rp99.000\nDiskon Rp1.000\nRef 12345').amount,'')
  assert.equal(receiptDetails('Total Rp2.000\nTotal Rp3.000').amount,'')
  assert.equal(receiptDetails('01/04/2025\n02/04/2025').day,'')
  assert.equal(receiptDetails('Kopi 12000\nSabun 15000\nTotal 27000').category,'')
  assert.equal(receiptDetails('Total item 2\nTotal Rp34.000').amount,34000)
  assert.equal(receiptDetails('Kopi Rp50.000\nTotal bayar Rp??').amount,'')
  const split=receiptDetails('Metode Pembayaran\nDANA\nKategori\nMakanan & Minuman\nTotal 14.000')
  assert.deepEqual([split.provider,split.category,split.amount],['dana','Makanan',14000])
})

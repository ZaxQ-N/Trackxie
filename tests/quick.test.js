import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {localData,quick} from '../src/finance.js'

const file=readFileSync(new URL('../Kamus-Pengeluaran-Indonesia-Trackxie.html',import.meta.url),'utf8')
const {groups,examples}=JSON.parse(file.match(/<script id="data" type="application\/json">(.*?)<\/script>/s)[1])
const labels=['Makanan','Transportasi','Pendidikan','Belanja',null,'Pulsa','Uang saku']
const data=localData()
const category=r=>data.categories.find(c=>c.id===r.category)?.name??null

test('Catat cepat memahami bahasa sehari-hari tanpa menebak transaksi samar',()=>{
  const cases={
    'Makanan':[
      'abis mkn siang 15k','td jajan seblak 12rb','ngopiii 18k','mam nasgor 14k',
      'ngemil cilok 5k','es teh maniss 4k','beli seblakk 10rb','pgn ngemil boba 17k',
      'beli seblka 13k','nyemil 7rb','ngafe beli kopsus 23k','sarapan bubur 10rb',
      'naspad 18k','nasi gorenng 12k','grabfodo 25k','go fud 22k',
      'gofud 21k','ayam geprek 15 rebu','baksoo 12k','pesen shopeefud 16k',
      'maem 10k','beli sbllak 10k','jjn 8rb','mkn siang di kmpus 17k',
      'ngopi 12,5k','beli 2 es teh 8rb','beli indomi 5k','kopii 18k',
      'seblak15k','gofood ceban',
    ],
    'Transportasi':[
      'ojol ke kampus 15k','ngojol 12k','gojek ke sklh 18rb','naek grab 14k',
      'grabbike 15k','grabbaik 13k','gocar 35rb','goried 14rb',
      'gojekk ke kampus 20k','go ride 13k','isi bnsn 30k','bensin 50rb',
      'isi benzin 30rb','parkirr 3k','prkr 2rb','pakir 5k',
      'naik angkot 7rb','angkod 5k','naik tj 3500','krl 5k',
      'naek mrt 14k','ojek online 10k','parkir goceng',
    ],
    'Pendidikan':[
      'byr spp 350k','bayar ukt 3,5jt','beli bku 20k','beli bukuu 25k',
      'fotocopy tugas 5k','fotokopi 10rb','fotokpi 6rb','fotokopy tugas 6rb',
      'ngeprint 10k','print tgs 5k','beli pulpn 3k','beli pulpen 4k',
      'les mtk 80k','beli atk 15rb','byr kas kls 10k','iuran sklh 20k',
      'beli novel 45rb','byr pendaftaran beasiswa 20k',
    ],
    'Belanja':[
      'beli bju 70k','blnja bulanan 250k','checkout skincare 100k','beli skinker 80k',
      'skincrae 60k','jajan skincare 80k','beli kaos 50rb','co hoodie 120rb',
      'beli chager 70k','beli spatu 150rb','beli shampo 22k','beli sabun 10k',
      'casing hp 25rb','beli sendal 20k','beli kaos kaki 15k','bli rak bku 70rb',
    ],
    'Pulsa':[
      'isi plsa 20rb','beli kouta 25k','kuotaa 50rb','isi kuota 10gb 50rb',
      'beli pket data 35k','paket inet 20k','beli pulsa 20k',
    ],
    'Uang saku':[
      'dikasih nyokap 200k','dpt uang jajan 50rb','dpt duit dr bokap 150rb','dikasi mama 100k',
      'duit jajan 50k','uang jajan 10rb','uang saku 1jt','dikasih buat beli buku 30k',
    ],
    'Gaji':[
      'gajian 3jt','gaji freelance 1,5jt','dapet bonus 100k','upah kerja 150k',
    ],
    'Lainnya':[
      'nongkrong 30k','gojek 20k','grab 10rb','checkout shopee 45k',
      'bayar kos 1jt','topup 50rb','transfer 20k','bayar laundry 25k',
      'kaos dan kopi 50rb','nabung 100rb','traktir temen 25k','admin 5k',
      'refund 20k','iuran 25rb','bantu ortu 50k','bayar hutang 250rb',
      'tiket konser 250rb','byr listrik 100rb','ganti rugi 15k','biaya dokter 150rb',
    ],
  }
  for(const [label,phrases] of Object.entries(cases))for(const text of phrases){
    const r=quick(text,data)
    assert.equal(category(r)??'Lainnya',label,text)
    assert.equal(r.kind,['Uang saku','Gaji'].includes(label)?'income':'expense',text)
  }
})

test('singkatan dompet, tanggal dan nominal tetap mempertahankan catatan asli',()=>{
  const gopay={...data.wallets[0],id:crypto.randomUUID(),name:'GoPay',main:false,kind:'E-Wallet',icon:'gopay'}
  const book={...data,wallets:[...data.wallets,gopay]}
  for(const [text,memo,amount] of [
    ['kmrn ngopiii 12,5k pke gpy','ngopiii',12500],
    ['seblak15k pk gpay kemaren','seblak',15000],
    ['kmren prkr goceng go-pay','prkr',5000],
    ['kmrin mkn ceban go pay','mkn',10000],
    ['kmrn makan siang 15rb, pake gopay.','makan siang',15000],
    ['byr grabfodo 20 rebu via GoPay kmrn','byr grabfodo',20000]
  ]){
    const r=quick(text,book,'2026-01-01')
    assert.deepEqual([r.memo,r.amount,r.day,r.wallet],[memo,amount,'2025-12-31',gopay.id],text)
  }
  assert.equal(quick('kaos 50rb spay',book).wallet,'')
  for(const text of ['kopi goceng 15k','seblak ceban atau goceng','boba 1O0k','kopi 15kk','bensin 20 30rb','mkn 15k gpy cash','kopi gocap',
    'beli 2 kopi 20kk','beli 2 teh 1O0k','jajan kopi 15 rbb','mkn 10 ato 20k','teh 10 sm 20k'])assert.throws(()=>quick(text,book),undefined,text)
})

test('bahasa percakapan pada catatan gabungan',()=>{
  for(const [text,label] of [
    ['ngegojek ke kampus 12k','Transportasi'],['gojekin adek 15rb','Transportasi'],
    ['cetak laprak 20k','Pendidikan'],['beli paketan 55rb','Pulsa'],
    ['beli 2 somay 10 rebu','Makanan'],['dpt uang hasil freelance 1jt','Gaji'],
    ['dpt transferan dr nyokap 1jt','Uang saku'],['nyokap ngasih 100rb','Uang saku'],
    ['gw ngasih temen 25k',null],['nongki 30rb',null],['nonton bioskop 45k',null]
  ])assert.equal(category(quick(text,data)),label,text)
})

test('semua istilah kamus mempertahankan nominal, memo dan dompet',()=>{
  for(const [c,,,words] of groups)for(const word of words){
    const r=quick(word+' 15k',data)
    assert.equal(category(r),labels[c],word)
    assert.equal(r.kind,'expense',word)
    assert.equal(r.amount,15000,word)
    assert.equal(r.memo,word,word)
    assert.equal(r.wallet,data.wallets[0].id,word)
  }
})

test('contoh kamus memakai tujuan pembayaran dan arah uang',()=>{
  for(const [c,text] of examples){
    const r=quick(text+' 15k',data)
    assert.equal(category(r),labels[c],text)
    assert.equal(r.kind,c===6?'income':'expense',text)
  }
})

test('konteks, ejaan, kode produk dan kategori arsip',()=>{
  for(const [text,label] of [
    ['25rb GRAB-FOOD via cash','Makanan'],['GoJek ke kampus 20rb','Transportasi'],
    ['BELANJA pempek 30 ribu','Makanan'],['grab mart sabun 10k','Belanja'],
    ['buku dan kopi 25k',null],['beli di toko buku 20k',null],
    ['GoSend 8rb',null],['bonus 500rb','Gaji'],['bayar pulsa 20k','Pulsa'],
    ['beli novel di toko buku 45rb','Pendidikan'],['tas belanja 15k','Belanja'],
    ['ojol ke warung makan 12k','Transportasi'],['petugas 14k',null],
    ['kopi dan teh 15k','Makanan'],['beli novel buat kado 50k','Belanja'],
    ['paket kiriman 20k',null],['apel pagi 10k',null],['beli apel 15k','Makanan'],
    ['kartu SIM 30rb','Pulsa'],['router WiFi 200k','Belanja'],['ongkos dan uang les 40k',null],
    ['dikasih uang buat beli buku 50k','Uang saku'],['beli kopi bonus roti 20k','Makanan']
  ])assert.equal(category(quick(text,data)),label,text)
  const bank={...data.wallets[0],id:crypto.randomUUID(),name:'Mandiri',main:false,kind:'Bank'}
  const book={...data,wallets:[...data.wallets,bank]}
  const r=quick('Ujian mandiri 350k via Mandiri',book)
  assert.equal(r.memo,'Ujian mandiri')
  assert.equal(r.wallet,bank.id)
  assert.equal(quick('50k BP 92',data).amount,50000)
  for(const text of ['Pertamax Green 95','BP 92','Revvo 92 10k 20k','kopi 12k 20k'])assert.throws(()=>quick(text,data),undefined,text)
  const archived=data.categories.map(c=>({...c,archived:true}))
  assert.equal(quick('pempek 15k',{...data,categories:archived}).category,null)
})

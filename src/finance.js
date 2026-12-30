import {today, validDate, validEntry, delta, credit, cost, isLoan, principal} from './ledger.js'
import {expenseCategory} from './kamus.js'

export const walletTypes=['Cash','Bank','E-Wallet','Custom']
export const icons=['cash','bank','wallet','book','food','bus','bag','phone']
export const brands={
  gopay:{name:'GoPay',kind:'E-Wallet',color:'#00aacf'},
  bni:{name:'BNI',kind:'Bank',color:'#005b65'}
}
const columns={
  wallets:'id name kind icon color archived main',categories:'id name kind icon color archived',
  budgets:'id period payday reserve include_income',
  entries:'id kind amount day memo wallet destination category fee stamp'
}
export const tables=Object.keys(columns)
export const maximum=999999999999
const dateMs=86400000
export const shift=(day,n)=>new Date(Date.parse(day)+n*dateMs).toISOString().slice(0,10)
export const days=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/dateMs)
export function nextMonth(day){
  const d=new Date(day),n=d.getUTCDate()
  d.setUTCDate(1)
  d.setUTCMonth(d.getUTCMonth()+2,0)
  d.setUTCDate(Math.min(n,d.getUTCDate()))
  return d.toISOString().slice(0,10)
}

export function localData(old=[]){
  const id='00000000-0000-4000-8000-000000000001'
  const categories=['Makanan','Transportasi','Pendidikan','Pulsa','Belanja','Uang saku','Gaji'].map((name,i)=>({
    name,id:crypto.randomUUID(),kind:i<5?'expense':'income',archived:false,
    icon:['food','bus','book','phone','bag','cash','bank'][i],
    color:['#ab5229','#216756','#75497a','#38589b','#a12f50','#216756','#38589b'][i]
  }))
  return {wallets:[{id,name:'Tunai',kind:'Cash',icon:'cash',color:'#1c322d',main:true,archived:false}],
    categories,budgets:[],
    entries:old.map((row,i)=>({...row,wallet:id,destination:null,category:null,fee:0,stamp:old.length-i}))}
}

export function balances(data){
  const wallets=new Map(data.wallets.map(w=>[w.id,0n]))
  let total=0n,free=-BigInt(data.budgets[0]?.reserve??0)
  for(const row of data.entries){
    const move=row.kind==='transfer'?BigInt(row.amount):0n
    const net=delta(row)
    total+=net
    if(!isLoan(row.kind))free+=net
    wallets.set(row.wallet,wallets.get(row.wallet)+net-move)
    if(move)wallets.set(row.destination,wallets.get(row.destination)+move)
  }
  return {wallets,total,free}
}

export function daily(data,day=today(),sums=balances(data)){
  const plan=data.budgets[0]
  if(!plan)return null
  const count=days(day,plan.payday)
  if(count<=0)return {ended:true}
  let spent=0n,income=0n
  for(const row of data.entries)if(row.day===day){
    spent+=cost(row)
    income+=credit(row)
  }
  const available=sums.free+spent-(plan.include_income?0n:income)
  const budget=available>0n?available/BigInt(count):0n
  const left=budget-spent
  const state=sums.free<0n?'Dana tidak mencukupi':left<0n?'Melebihi batas':spent>0n && spent*5n>=budget*4n?'Mendekati batas':budget===0n?'Belum ada anggaran':'Normal'
  return {count,budget,spent,left,state,percent:left<=0n&&spent?100:budget?Number(spent*100n/budget):0}
}

const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(x)
const money=x=>Number.isSafeInteger(x)&&x>=0&&x<=maximum
const check=(value,msg='Data tidak valid.')=>{if(!value)throw Error(msg)}
export function loanBook(entries,day=today()){
  const loans=new Map()
  for(const row of entries){
    if(principal(row.kind))loans.set(row.id,{row,left:row.amount})
  }
  for(const payment of entries){
    if(!payment.loan_id)continue
    const loan=loans.get(payment.loan_id)
    check(loan&&payment.kind===(loan.row.kind==='borrow'?'repay':'collect'),'Pinjaman tidak ditemukan atau jenisnya berbeda.')
    check(payment.day>=loan.row.day,'Tanggal cicilan mendahului pinjaman.')
    loan.left-=payment.amount
    check(loan.left>=0,'Pembayaran melebihi sisa pinjaman.')
  }
  for(const loan of loans.values()){
    const {row,left}=loan
    loan.status=!left?'Lunas':row.due&&row.due<day?'Terlambat':left<row.amount?'Dicicil':'Belum lunas'
  }
  return loans
}

export function validate(data){
  const ids={}
  for(const table of tables){
    check(Array.isArray(data[table]))
    ids[table]=new Map()
    const fields=columns[table].split(' ')
    for(const row of data[table]){
      check(row && uuid(row.id)&&!ids[table].has(row.id))
      const extra=table==='entries'&&isLoan(row.kind)?(principal(row.kind)?['person','due','historical']:['loan_id']):[]
      check(Object.keys(row).length===fields.length+extra.length&&fields.every(key=>Object.hasOwn(row,key))&&extra.every(key=>Object.hasOwn(row,key)))
      ids[table].set(row.id,row)
    }
  }
  for(const item of [...data.wallets,...data.categories]){
    check(typeof item.name==='string'&&item.name.trim()&&item.name.length<=40,'Periksa nama.')
  }
  for(const item of [...data.wallets,...data.categories]){
    const brand=walletTypes.includes(item.kind)&&typeof item.icon==='string'&&Object.hasOwn(brands,item.icon)
    check((icons.includes(item.icon)||brand)&&typeof item.color==='string'&&/^#[0-9a-f]{6}$/i.test(item.color)&&typeof item.archived==='boolean')
  }
  check(data.wallets.filter(w=>w.main).length===1,'Pilih satu dompet utama.')
  for(const w of data.wallets)check(walletTypes.includes(w.kind)&&typeof w.main==='boolean'&&!(w.main&&w.archived),'Pilih dompet utama lain dahulu.')
  for(const c of data.categories)check(['expense','income'].includes(c.kind))
  const start=new Set()
  // V1 allowed the current calendar day in eastern Indonesia.
  const legacyDay=today(new Date(Date.now()+2*3600000))
  for(const e of data.entries){
    check(validEntry(e)&&e.day<=legacyDay&&Number.isSafeInteger(e.stamp)&&e.stamp>=0&&money(e.fee),'Periksa nominal, tanggal, dan keterangan.')
    check(ids.wallets.has(e.wallet),'Dompet masih digunakan atau tidak ditemukan.')
    if(isLoan(e.kind)){
      check(e.category===null)
      if(principal(e.kind)){
        check(typeof e.person==='string'&&e.person.trim()&&e.person.length<=60&&typeof e.historical==='boolean','Periksa nama peminjam atau pemberi pinjaman.')
        check(e.due===null||validDate(e.due)&&e.due>=e.day,'Jatuh tempo mendahului tanggal pinjaman.')
      }else check(uuid(e.loan_id))
    }
    if(e.kind==='transfer'){
      check(ids.wallets.has(e.destination)&&e.wallet!==e.destination,'Pilih dua dompet berbeda.')
      check(e.category===null)
    }else check(e.destination===null&&e.fee===0)
    if(e.kind==='opening'){
      check(!start.has(e.wallet)&&e.category===null,'Dompet sudah memiliki saldo awal.')
      start.add(e.wallet)
    }
    if(e.category!==null)check(ids.categories.get(e.category)?.kind===(e.kind==='income'?'income':'expense'),'Kategori tidak sesuai.')
  }
  loanBook(data.entries)
  check(data.budgets.length<=1)
  for(const b of data.budgets)check(['week','month','custom'].includes(b.period)&&validDate(b.payday)&&money(b.reserve)&&typeof b.include_income==='boolean')
  return data
}

export const ordered=(a,b)=>b.day.localeCompare(a.day)||b.stamp-a.stamp||b.id.localeCompare(a.id)
export function filterEntries(rows,f){
  const query=(f.search||'').trim().toLowerCase()
  const people=new Map(rows.filter(e=>e.person).map(e=>[e.id,e.person]))
  const list=rows.filter(e=>(!query||e.memo.toLowerCase().includes(query)||(e.person||people.get(e.loan_id))?.toLowerCase().includes(query))&&(!f.from||e.day>=f.from)&&(!f.until||e.day<=f.until)
    &&(!f.wallet||e.wallet===f.wallet||e.destination===f.wallet)
    &&(!f.category||(e.category||'other')===f.category&&!['opening','transfer'].includes(e.kind)&&!isLoan(e.kind))
    &&(!f.kind||e.kind===f.kind||(f.kind==='expense'&&e.kind==='gopay')||(f.kind==='borrow'&&e.kind==='repay')||(f.kind==='lend'&&e.kind==='collect')))
  if(f.sort==='old')return list.reverse()
  if(f.sort==='high'||f.sort==='low')list.sort((a,b)=>f.sort==='high'?b.amount-a.amount:a.amount-b.amount)
  return list
}

const walletAliases=new Map([['gpy','gopay'],['gpay','gopay'],['go-pay','gopay'],['go pay','gopay'],['spay','shopeepay'],['shopee pay','shopeepay']])
const known=['cash','tunai','gopay','bca','bri','bni','mandiri','dana','ovo','shopeepay',...walletAliases.keys()]
const rupiah={seceng:1000,noceng:2000,goceng:5000,ceban:10000,goban:50000}
const pricePattern=/\b(?:rp\.?\s*)?(\d[\d.,]*)(?:\s*(ribu|rebu|rbu|juta|rb|jt|k))?\b/gi
function priceValue(num,unit){
  const factor=!unit?1:/^j/i.test(unit)?1000000:1000
  let amount
  if(factor===1&&/^\d{1,3}(?:\.\d{3})+(?:,00)?$/.test(num))amount=Number(num.replace(',00','').replaceAll('.',''))
  else if(/^\d+$/.test(num)||factor===1&&/^\d+,00$/.test(num))amount=Number(num.replace(',00',''))*factor
  else if(factor>1&&/^\d+[.,]\d{1,2}$/.test(num))amount=Math.round(Number(num.replace(',','.'))*factor)
  check(money(amount),'Nominal belum jelas. Coba 15000 atau 15rb.')
  return amount
}

const walletNames=data=>[...new Set([...data.wallets.map(w=>w.name.toLowerCase()),...known])].sort((a,b)=>b.length-a.length)
function walletFor(data,token){
  const name=data.wallets.some(w=>w.name.toLowerCase()===token)?token:walletAliases.get(token)??token
  const active=data.wallets.filter(w=>!w.archived)
  const named=active.filter(w=>w.name.toLowerCase()===name)
  const matched=named.length?named:active.filter(w=>['cash','tunai'].includes(name)?w.kind==='Cash':w.icon===name)
  check(matched.length<=1,'Pilih dompet di formulir manual.')
  return matched[0]
}

export const topUpPrefix=/^(?:top[ -]?up(?: saldo)?|isi (?:ulang )?saldo)\s+(?:ke\s+)?/i
export function topUp(text,data){
  const phrase=text.trim().replace(/[.!?]+$/,'').replace(/\s+/g,' ').toLowerCase()
  if(!topUpPrefix.test(phrase))return
  const rest=phrase.replace(topUpPrefix,'')
  const names=walletNames(data)
  const target=names.find(n=>rest===n||rest.startsWith(n+' ')||rest.startsWith(n+','))
  if(!target)return
  const tail=rest.slice(target.length).replace(/\b(?:fee|adminnya|administrasi)\b/g,'admin')
  if(/\b(?:buat|untuk|teman|orang lain)\b/.test(tail))return
  const to=walletFor(data,target)
  check(to,'Tambahkan atau aktifkan dompet tujuan di Profil dahulu.')
  let gross,fee
  const remaining=tail.replace(pricePattern,(_,num,unit,offset)=>{
    const value=priceValue(num,unit)
    if(/\badmin\s*(?:sebesar|[:=])?\s*$/.test(tail.slice(0,offset))){
      check(fee===undefined,'Masukkan satu biaya admin.')
      fee=value
    }else{
      check(gross===undefined&&value>0,'Masukkan satu total top up.')
      gross=value
    }
    return ' '
  })
  if(/\badmin\b/.test(remaining))check(fee!==undefined,'Periksa biaya admin.')
  const source=remaining.replace(/\b(?:(?:biaya )?admin|sebesar|total|termasuk|potong|dipotong|dengan|dan)\b|[,:=]/g,' ')
    .trim().replace(/^(?:menggunakan|pakai|pake|via|dari|dr|lewat)\s+/,'').trim().replace(/\s+/g,' ')
  check(!source||names.includes(source),'Periksa nominal dan dompet asal top up.')
  const from=source?walletFor(data,source):null
  check(!source||from,'Pilih dompet asal yang aktif.')
  check(from!==to,'Pilih dua dompet berbeda.')
  return {destination:to.id,wallet:from?.id,gross,fee,memo:'Top up '+to.name}
}

export function topUpAmount(gross,fee){
  check(money(gross)&&money(fee)&&gross>fee,'Total top up harus lebih besar dari biaya admin.')
  return gross-fee
}

export function quick(text,data,day=today()){
  let memo=text.trim().replace(/\s+/g,' ')
  const dates=memo.match(/\b(?:ke?m[ae]?r[ie]?n|h(?:ari|r) ini|\d{4}-\d\d-\d\d|\d{1,2}[/-]\d{1,2}[/-]\d{4})\b/gi)||[]
  if(dates.length>1)throw Error('Masukkan satu tanggal.')
  if(dates.length){
    const date=dates[0].toLowerCase()
    memo=memo.replace(dates[0],'')
    if(date.startsWith('k'))day=shift(day,-1)
    else if(/^\d/.test(date)){
      const parts=date.split(/[/-]/)
      day=parts[0].length===4?date:parts.reverse().map(n=>n.padStart(2,'0')).join('-')
      check(validDate(day)&&day<=today(),'Periksa tanggal transaksi.')
    }
  }
  let wallet=data.wallets.find(w=>w.main)
  const top=topUp(memo,data)
  if(top){
    const {destination,gross,fee=0,memo}=top
    check(gross,'Masukkan total top up.')
    return {kind:'transfer',wallet:top.wallet??(wallet.id===destination?'':wallet.id),destination,
      amount:topUpAmount(gross,fee),fee,memo,day,category:null}
  }
  const tokens=memo.trim().split(/\s+/)
  const names=walletNames(data)
  let mentioned=false
  for(let i=0;i<tokens.length;i++){
    const rest=tokens.slice(i).join(' ').toLowerCase()+' '
    const token=names.find(n=>rest.startsWith(n)&&/^[.,!?]? /.test(rest.slice(n.length)))
    if(!token)continue
    if(token==='mandiri'&&/^(ujian|belajar|jalur)$/i.test(tokens[i-1]))continue
    check(!mentioned,'Ada lebih dari satu dompet. Gunakan formulir transfer atau pilih satu dompet.')
    mentioned=true
    wallet=walletFor(data,token)
    const prefix=i>0&&/^(pakai|pake|pke|pakek|pk|pki|via|dari|dr)$/i.test(tokens[i-1])?1:0
    tokens.splice(i-prefix,token.split(' ').length+prefix)
    i-=1+prefix
  }
  memo=tokens.join(' ')
    .replace(/\b(?!rp\d)([a-z]{2,})(?=\d+(?:[.,]\d+)?(?:ribu|rebu|rbu|juta|rb|jt|k)\b)/gi,'$1 ')
    .replace(/\b(seceng|noceng|goceng|ceban|goban)\b/gi,word=>'Rp'+rupiah[word.toLowerCase()])
  // A malformed price must not turn the item count into the amount.
  check(!/\d\s*(?:kk+|rbb+|jtt+|o[\do]*(?:rb|k|jt))\b/i.test(memo),'Periksa kembali nominalnya.')
  const prices=[...memo.matchAll(pricePattern)]
    .filter(m=>!/\b(?:(?:bp|revvo) 92|pertamax green 95)$/i.test(memo.slice(0,m.index+m[0].length)))
  // A bare count before the item is distinct from one explicitly marked price.
  if(prices.length===2){
    const [count,price]=prices
    const between=memo.slice(count.index+count[0].length,price.index)
    if(/^\d{1,2}$/.test(count[0])&&/^\s+[a-z]/i.test(between)&&
      !/\b(atau|ato|dan|sampai|sampe|smp|s\.d|plus|sm|x|per|masing)\b|[@×]/i.test(between)&&
      (price[2]||/^rp/i.test(price[0])||/\btotal\s*$/i.test(between)))prices.shift()
  }
  check(prices.length===1&&!/[-+]\s*(?:rp\.?\s*)?\d/i.test(memo),'Masukkan tepat satu nominal.')
  const [raw,num,unit]=prices[0]
  const amount=priceValue(num,unit)
  check(amount>0,'Nominal belum jelas. Coba 15000 atau 15rb.')
  memo=(memo.slice(0,prices[0].index)+memo.slice(prices[0].index+raw.length).replace(/^[,.](?=\s|$)/,'')).trim().replace(/\s+/g,' ').replace(/\s+total$/i,'')
  const loan=quickLoan(memo)
  if(loan)return {...loan,amount,day,wallet:wallet?.id??'',category:null,memo:''}
  // "Dikasih uang buat beli buku" is income. "Bayar pendaftaran beasiswa" is not.
  const source=memo.split(/\b(?:bayar|byr|beli|bli|biaya|pendaftaran|ongkir|paket kiriman|ongkos kiriman|kiriman paket)\b/i,1)[0]
  const income=/\b(gaji(an)?|upah|bonus|freelance|pemasukan)\b/i.test(source)?'Gaji':
    /\b((uang|duit) (saku|jajan)|kiriman|beasiswa|dikasih?|diberi|(dpt|dapet|dapat|terima) (duit|uang|transferan)|(nyokap|bokap|mama|papa|ibu|ayah|ortu)(ku)? ngasih)\b/i.test(source)?'Uang saku':null
  const kind=income?'income':'expense'
  const label=income||expenseCategory(memo)
  const category=data.categories.find(c=>!c.archived&&c.kind===kind&&c.name===label)?.id??null
  return {kind,memo,amount,day,category,wallet:wallet?.id??''}
}

function quickLoan(memo){
  if(/^(?:pinj[ae]m|minj[ae]m) (?:buku|novel|komik|motor|mobil|sepeda)\b/i.test(memo))return null
  const rules=[
    ['repay',/^(?:bayar|byr|cicil|nyicil|lunasi|lunas(?:in)?)\s+(?:h?utang|pinjaman)(?:\s+(?:ke|sama))?\s+(.+)$/i],
    ['collect',/^(.+?)\s+(?:(?:balikin|ngembaliin|mengembalikan)(?:\s+(?:duit|uang|h?utang|pinjaman))?|(?:bayar|nyicil|melunasi)\s+(?:h?utang|pinjaman))$/i],
    ['collect',/^(?:terima (?:cicilan|pelunasan)|piutang dibayar)(?: dari)?\s+(.+)$/i],
    ['lend',/^(?:minj[ae]min|pinj[ae]min|pinjamkan|meminjamkan|piutang|kasih pinjaman)(?:\s+(?:duit|uang))?(?:\s+(?:ke|buat))?\s+(.+)$/i],
    ['borrow',/^(?:[pm]inj[ae]m|meminjam|h?utang|ngutang)(?:\s+(?:duit|uang))?(?:\s+(?:ke|dari|sama|sm))?\s+(.+)$/i]
  ]
  for(const [kind,pattern] of rules){
    const person=memo.match(pattern)?.[1].trim()
    if(person)return {kind,person}
  }
  return null
}

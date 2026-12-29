const months = ['jan','feb','mar','apr','mei','jun','jul','agu','sep','okt','nov','des']

export function today(now = new Date()) {
  return new Date(now.getTime()+7*3600000).toISOString().slice(0,10)
}

export function validDate(date) {
  return typeof date==='string' && /^\d{4}-\d\d-\d\d$/.test(date) && Number.isFinite(Date.parse(date)) &&
    new Date(date).toISOString().slice(0,10) === date && date >= '1900-01-01'
}

export const loanNames={borrow:'Utang',lend:'Piutang',repay:'Bayar utang',collect:'Pembayaran piutang'}
export const isLoan=kind=>Object.hasOwn(loanNames,kind)
export const principal=kind=>kind==='borrow'||kind==='lend'

export function validEntry(row) {
  return row && (['opening','income','expense','gopay','transfer'].includes(row.kind)||isLoan(row.kind)) &&
    Number.isSafeInteger(row.amount) && row.amount >= (row.kind==='opening'?0:1) && row.amount <= 999999999999 &&
    typeof row.memo==='string' && row.memo.trim().length > 0 && row.memo.length<=80 && validDate(row.day)
}

export const outgoing = kind => kind==='expense' || kind==='gopay'
export const cost = row => row.kind==='transfer' ? BigInt(row.fee) : outgoing(row.kind) ? BigInt(row.amount) : 0n
export const credit = row => row.kind==='income' ? BigInt(row.amount) : 0n
export function delta(row){
  if(row.kind==='opening')return BigInt(row.amount)
  if(!isLoan(row.kind))return credit(row)-cost(row)
  if(row.historical)return 0n
  return BigInt(row.kind==='borrow'||row.kind==='collect'?row.amount:-row.amount)
}

export function summary(items, month) {
  let total=0n, income=0n, expense=0n
  for (const row of items) {
    total += delta(row)
    if (row.day.startsWith(month)) {
      expense+=cost(row)
      income+=credit(row)
    }
  }
  const percent = expense===0n ? 0 : expense>=income ? 100 : Number(expense*10000n/income)/100
  return {total,income,expense,net:income-expense,percent}
}

function receiptDate(lines){
  const dates=new Set()
  const alias={aug:'agu',oct:'okt',dec:'des',may:'mei'}
  for(const line of lines){
    if(/jatuh tempo|due date|dicetak|batas waktu|expired|berlaku hingga|^jam\b/i.test(line))continue
    const iso=line.match(/\b(20\d\d)[./-](\d\d)[./-](\d\d)\b/)
    const local=line.toLowerCase().match(/\b(\d{1,2})[. /-]+([a-z]{3,10}|\d{1,2})[,. /-]+(20\d{2}|\d{2})\b/)
    if(!iso&&!local)continue
    let day
    if(iso)day=iso.slice(1).join('-')
    else{
      const short=local[2].slice(0,3)
      const month=Number(short)||months.indexOf(alias[short]||short)+1
      day=local[3].padStart(4,'20')+'-'+String(month).padStart(2,'0')+'-'+local[1].padStart(2,'0')
    }
    if(!validDate(day))continue
    if(/tanggal (transaksi|pembayaran)|waktu (transaksi|bayar)|paid on|transaction date/i.test(line))return day
    dates.add(day)
  }
  return dates.size===1?[...dates][0]:''
}

function price(text,requireCurrency=false){
  const match=text.match(/(?:^|\s|:)(?:(rp\.?|idr)\s*)?(\d{1,3}(?:[., ]\d{3})+|\d{1,12})(?:[.,]00)?(?:\s*(?:idr|rp))?$/i)
  if(!match||requireCurrency&&!match[1])return 0
  const value=Number(match[2].replace(/\D/g,''))
  return value<=999999999999?value:0
}

export function parseReceipt(text) {
  const lines=text.split(/\r?\n/).map(line=>line.trim().replace(/\s+/g,' ')).filter(Boolean)
  if(/\b(gagal|dibatalkan|ditolak|tertunda|menunggu pembayaran|belum dibayar|belum lunas|tidak berhasil|sedang diproses|dalam proses|pending|failed|cancelled|canceled|unpaid|processing)\b/i.test(text)){
    return {blocked:true,amount:'',day:'',memo:''}
  }
  const totals=[new Set(),new Set(),new Set(),new Set()]
  let fee=0
  for(const [i,line] of lines.entries()){
    const admin=/^(?:biaya (?:admin(?:istrasi)?|transfer|layanan)|admin|service fee|transfer fee)\b/i.test(line)
    if(/^(?:total|jumlah) (?:item|barang|produk|pesanan sementara|qty|kuantitas|unit|poin)\b/i.test(line))continue
    if(!admin&&/\b(saldo|balance|biaya|diskon|cashback|promo|voucher|kembalian|kembali|change|tunai|subtotal|sub total|potongan|pajak|ppn|referensi|rekening|ref|ongkir|poin|hemat)\b/i.test(line))continue
    let rank=3
    if(/^(?:grand total|total (?:pembayaran|bayar|dibayar|akhir|tagihan|debit)|jumlah (?:yang )?dibayar|amount paid|total paid|total payment|total yang (?:harus )?dibayar)\b/i.test(line))rank=0
    else if(/^total\b/i.test(line))rank=1
    else if(/^(?:nominal|jumlah|nilai transaksi|amount|transfer sebesar|harga akhir)\b/i.test(line))rank=2
    const labeled=admin||rank<3
    let value=price(line,!labeled)
    if(!value&&labeled&&/^[^\d]+$/.test(line)&&/^(?:rp\.?|idr|\d)/i.test(lines[i+1]||''))value=price(lines[i+1])
    if(admin)fee+=value
    else if(value||rank<2)totals[rank].add(value)
  }
  const candidates=totals.find(values=>values.size)
  let amount=candidates?.size===1?[...candidates][0]||'':''
  if(amount&&fee&&candidates===totals[2])amount+=fee
  if(amount>999999999999)amount=''
  const merchant=text.match(/^(?:bayar ke|pembayaran (?:ke|di)|nama (?:merchant|toko|penerima)|merchant|penerima|tujuan|ke|paid to|recipient|toko|penjual)\b[ \t:=-]*\n?[ \t]*([^\n]+)/im)?.[1].trim()
  const memo=merchant&&!/\b(?:rp|idr|total|tanggal|nominal|saldo)\b|\d{6,}/i.test(merchant)?merchant.slice(0,80):''
  const result={amount,day:receiptDate(lines),memo}
  if(fee)result.fee=fee
  return result
}

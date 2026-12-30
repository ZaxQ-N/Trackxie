import {parseReceipt} from './ledger.js'
import {expenseCategory} from './kamus.js'
import {topUpPrefix} from './finance.js'

const providers=/\b(go[ -]?pay|shopee[ -]?pay|ovo|dana|linkaja|bca|mybca|bni|wondr|brimo|bri|mandiri|livin|jago|seabank|blu|tunai|cash)\b/gi
const aliases={brimo:'bri',mybca:'bca',wondr:'bni',livin:'mandiri',cash:'tunai'}

export function receiptDetails(text){
  const result=parseReceipt(text)
  if(result.blocked)return result
  const lines=text.split(/\r?\n/).map(line=>line.trim()).filter(Boolean)
  const topUps=lines.filter(line=>topUpPrefix.test(line))
  if(!result.memo&&topUps.length===1){
    const target=topUps[0].replace(topUpPrefix,'').replace(/\s+berhasil$/i,'').trim()
    if(/^(go[ -]?pay|shopee[ -]?pay|ovo|dana|linkaja)$/i.test(target))result.memo='Top up '+target
  }
  const source=[]
  for(const [i,line] of lines.entries()){
    const label=line.match(/^(metode pembayaran|dibayar dengan|sumber dana|payment method|dari rekening|bayar pakai)\b\s*:?\s*/i)
    if(label)source.push(line.slice(label[0].length)||lines[i+1]||'')
  }
  const hints=source.length||topUpPrefix.test(result.memo)?source:
    lines.filter(line=>!/\b(penerima|tujuan|merchant|transfer ke|bayar ke|saldo|sumber dana)\b/i.test(line))
  const brands=new Set(hints.join(' ').match(providers)?.map(value=>{
    const key=value.toLowerCase().replace(/[ -]/g,'')
    return aliases[key]||key
  }))
  if(brands.size===1)result.provider=[...brands][0]
  const label=text.match(/^(?:kategori|category)\b\s*:?\s*([^\n]+)/im)?.[1].trim()
  const categories=new Set()
  for(const line of lines){
    if(/\b(total|subtotal|dibayar|pembayaran|status|saldo|nominal|biaya|waktu|tanggal|referensi|transaksi|rekening|diskon|kembalian|admin|sumber dana|penerima|tujuan|transfer)\b/i.test(line))continue
    const item=expenseCategory(line)
    if(item)categories.add(item)
  }
  result.category=label||expenseCategory(result.memo)||(categories.size===1?[...categories][0]:'')
  if(label&&/^(makanan (?:dan|&) minuman|kuliner|food & beverage)$/i.test(label))result.category='Makanan'
  return result
}

export function receiptWallet(wallets,provider){
  const active=wallets.filter(w=>!w.archived)
  if(!provider)return active.find(w=>w.main)?.id
  const matches=active.filter(w=>w.name.toLowerCase().replace(/[ -]/g,'')===provider||
    w.icon===provider||provider==='tunai'&&w.kind==='Cash')
  return matches.length===1?matches[0].id:''
}

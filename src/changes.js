import {validate,tables,ordered} from './finance.js'
import {today} from './ledger.js'

export const change=(table,next,old=null)=>({table,id:(next||old).id,before:old,next})
export function same(a,b){
  if(!a||!b)return a===b
  const keys=Object.keys(a)
  return keys.length===Object.keys(b).length&&keys.every(k=>a[k]===b[k])
}

export function apply(data,changes){
  const result={...data}
  for(const table of new Set(changes.map(c=>c.table))){
    const map=new Map(data[table].map(row=>[row.id,row]))
    for(const c of changes){
      if(c.table!==table)continue
      if(!same(map.get(c.id)??null,c.before))throw Error('Catatan berubah di perangkat lain. Periksa kembali.')
      if(c.next)map.set(c.id,c.next)
      else map.delete(c.id)
    }
    result[table]=[...map.values()]
    if(table==='entries')result.entries.sort(ordered)
  }
  return validate(result)
}

export function restore(data,backup,owner){
  if(backup.version!==2||backup.owner!==owner)throw Error('Cadangan bukan milik akun ini atau versinya berbeda.')
  validate(backup.data)
  const now=today()
  if(backup.data.entries.some(e=>e.day>now))throw Error('Periksa tanggal transaksi.')
  const changes=[]
  for(const table of tables){
    const next=new Map(backup.data[table].map(item=>[item.id,item]))
    for(const item of data[table]){
      const updated=next.get(item.id)??null
      if(!same(item,updated))changes.push(change(table,updated,item))
      next.delete(item.id)
    }
    for(const item of next.values())changes.push(change(table,item))
  }
  return changes
}

export function backup(data,owner){
  data=Object.fromEntries(tables.map(table=>[table,data[table]]))
  return JSON.stringify({owner,version:2,data})
}

export function csv(data){
  const names=new Map([...data.wallets,...data.categories].map(r=>[r.id,r.name]))
  const people=new Map(data.entries.filter(e=>e.person).map(e=>[e.id,e.person]))
  const cell=value=>{
    let str=String(value??'')
    if(/^[\s]*[=+@-]/.test(str))str="'"+str
    return '"'+str.replaceAll('"','""')+'"'
  }
  return '\ufeffTanggal,Jenis,Keterangan,Dompet,Tujuan,Kategori,Nominal,Biaya,Nama,Jatuh tempo,Sudah masuk saldo,ID pinjaman\r\n'+data.entries.map(e=>
    [e.day,e.kind,e.memo,names.get(e.wallet),names.get(e.destination),names.get(e.category),e.amount,e.fee,
      e.person||people.get(e.loan_id),e.due,e.historical,e.person?e.id:e.loan_id].map(cell).join(',')
  ).join('\r\n')
}

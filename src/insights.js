import {cost,credit,today} from './ledger.js'
import {days,shift} from './finance.js'

const periods={week:'minggu',month:'bulan',year:'tahun'}
function bounds(day,period){
  if(period==='week'){
    const start=shift(day,-((new Date(day).getUTCDay()+6)%7))
    return [start,shift(start,-7)]
  }
  if(period==='month'){
    const start=day.slice(0,7)+'-01'
    return [start,shift(start,-1).slice(0,7)+'-01']
  }
  return [day.slice(0,4)+'-01-01',(Number(day.slice(0,4))-1)+'-01-01']
}

export function insights(data,period,day=today()){
  const [start,prior]=bounds(day,period)
  const length=days(start,day)+1
  const previousEnd=shift(prior,Math.min(days(prior,start),length)-1)
  const groups=new Map(),priorGroups=new Map()
  const bars=Array(period==='year'?Number(day.slice(5,7)):length).fill(0n)
  let income=0n,expense=0n,before=0n
  for(const row of data.entries){
    if(row.day<prior||row.day>day)continue
    const amount=cost(row)
    const key=row.kind==='transfer'?'fee':row.category
    if(row.day<start){
      if(row.day<=previousEnd){
        before+=amount
        priorGroups.set(key,(priorGroups.get(key)||0n)+amount)
      }
      continue
    }
    income+=credit(row)
    if(!amount)continue
    expense+=amount
    groups.set(key,(groups.get(key)||0n)+amount)
    bars[period==='year'?Number(row.day.slice(5,7))-1:days(start,row.day)]+=amount
  }
  const distribution=[...groups].sort((a,b)=>Number(b[1]-a[1]))
  let message=''
  if(before>0n&&expense>0n){
    const [top,value]=distribution[0]
    const category=priorGroups.get(top)&&data.categories.find(c=>c.id===top)
    const subject=category?'Pengeluaran '+category.name:'Pengeluaran'
    const base=category?priorGroups.get(top):before
    const amount=category?value:expense
    const pct=Number((amount-base)*1000n/base)/10
    if(pct)message=subject+(pct>0?' naik ':' turun ')+Math.abs(pct).toLocaleString('id-ID')+'% dibanding awal '+periods[period]+' lalu.'
    else if(amount===base)message=subject+' sama dengan periode sebelumnya.'
  }
  return {distribution,income,expense,bars,average:expense/BigInt(length),before,message,start,prior,previousEnd}
}

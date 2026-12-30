import {cost,credit,today} from './ledger.js'
import {days,shift} from './finance.js'

const periods={week:'minggu',month:'bulan',year:'tahun'}
export function percentage(value,base){
  if(!base)return null
  const tenths=((value<0n?-value:value)*1000n+base/2n)/base
  return (value<0n?-1:1)*Number(tenths)/10
}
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
  const span=Math.min(days(prior,start),length)
  const previousEnd=shift(prior,span-1),currentEnd=shift(start,span-1)
  const groups=new Map(),priorGroups=new Map(),comparable=new Map()
  const bars=Array(period==='year'?Number(day.slice(5,7)):length).fill(0n)
  const incomeBars=Array(bars.length).fill(0n)
  let previousIncome=0n,comparedIncome=0n
  let income=0n,expense=0n,before=0n,compared=0n
  for(const row of data.entries){
    if(row.day<prior||row.day>day)continue
    const amount=cost(row),earned=credit(row)
    if(!amount&&!earned)continue
    const key=row.kind==='transfer'?'fee':row.category
    if(row.day<start){
      if(row.day<=previousEnd){
        previousIncome+=earned
        if(!amount)continue
        before+=amount
        priorGroups.set(key,(priorGroups.get(key)||0n)+amount)
      }
      continue
    }
    const index=period==='year'?Number(row.day.slice(5,7))-1:days(start,row.day)
    income+=earned
    incomeBars[index]+=earned
    if(row.day<=currentEnd)comparedIncome+=earned
    if(!amount)continue
    expense+=amount
    groups.set(key,(groups.get(key)||0n)+amount)
    if(row.day<=currentEnd){
      compared+=amount
      comparable.set(key,(comparable.get(key)||0n)+amount)
    }
    bars[index]+=amount
  }
  const distribution=[...groups].sort((a,b)=>Number(b[1]-a[1]))
  let message=''
  if(before>0n&&compared>0n){
    const [top]=distribution[0]
    const category=priorGroups.get(top)&&data.categories.find(c=>c.id===top)
    const subject=category?'Pengeluaran '+category.name:'Pengeluaran'
    const base=category?priorGroups.get(top):before
    const amount=category?(comparable.get(top)??0n):compared
    const diff=amount-base
    const pct=Math.abs(percentage(diff,base))
    if(pct)message=subject+(diff>0n?' naik ':' turun ')+pct.toLocaleString('id-ID')+'% dibanding awal '+periods[period]+' lalu.'
    else if(amount===base)message=subject+' sama dengan periode sebelumnya.'
  }
  return {distribution,income,expense,bars,incomeBars,average:expense/BigInt(length),before,message,start,prior,previousEnd,
    expenseChange:percentage(compared-before,before),incomeChange:percentage(comparedIncome-previousIncome,previousIncome)}
}

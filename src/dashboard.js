import {$,rp,esc,dateLabel} from './ui.js'
import {shift} from './finance.js'
import {insights,percentage} from './insights.js'

const counters=new Map()
export function clearDashboard(){
  for(const [el,{frame}] of counters){
    cancelAnimationFrame(frame)
    el.removeAttribute('aria-busy')
  }
  counters.clear()
  $('trends').replaceChildren()
}

export function countTo(el,value,animate){
  const previous=counters.get(el)
  if(previous?.value===value)return
  if(previous)cancelAnimationFrame(previous.frame)
  const from=previous?.current??0n
  const counter={value,current:from}
  counters.set(el,counter)
  const start=performance.now()
  if(animate&&from!==value)el.setAttribute('aria-busy','true')
  function tick(now){
    const left=animate&&from!==value?Math.max(0,1-(now-start)/420):0
    counter.current=value-(value-from)*BigInt(Math.round(left**3*10000))/10000n
    el.textContent=rp(counter.current)
    if(left>0)counter.frame=requestAnimationFrame(tick)
    else el.removeAttribute('aria-busy')
  }
  tick(start)
  return true
}

function spark(label,values,change,start){
  const box=document.createElement('div')
  box.className='spark'
  const last=values.length-1
  const max=values.reduce((a,b)=>a>b?a:b,1n)
  const x=i=>last?100*i/last:50
  const y=i=>36-Number(values[i]*3200n/max)/100
  const points=values.map((_,i)=>x(i)+','+y(i)).join(' ')
  const delta=change===null?'—':(change>0?'+':'')+(change||0).toLocaleString('id-ID')+'%'
  box.innerHTML='<span>'+delta+'</span><div><svg aria-hidden="true" viewBox="0 0 100 40" preserveAspectRatio="none">'+
    '<polyline fill="none" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke" points="'+points+'"/></svg>'+
    '<i></i><input type="range" aria-label="'+label+' harian" min="0" max="'+last+'" value="'+last+'"><small></small></div>'
  const input=box.querySelector('input'),tip=box.querySelector('small'),dot=box.querySelector('i')
  function select(i){
    input.value=i
    dot.style.left=x(i)+'%'
    dot.style.top=y(i)*2.5+'%'
    tip.textContent=dateLabel(shift(start,i))+' · '+rp(values[i])
    input.setAttribute('aria-valuetext',tip.textContent)
  }
  input.oninput=()=>select(input.valueAsNumber)
  // Mobile range controls can change value without receiving focus.
  input.onpointerdown=e=>{if(e.pointerType==='touch')input.focus({preventScroll:true})}
  input.onpointermove=e=>{
    if(e.pointerType==='mouse'&&!e.buttons){
      const rect=input.getBoundingClientRect()
      select(Math.round(last*Math.min(1,Math.max(0,(e.clientX-rect.left)/rect.width))))
    }
  }
  input.onpointerleave=()=>{if(!input.matches(':focus'))select(last)}
  input.onblur=()=>select(last)
  select(last)
  return box
}

export function trends(data,day){
  const root=$('trends')
  root.replaceChildren()
  const s=insights(data,'month',day)
  if(!s.income&&!s.expense&&s.incomeChange===null&&s.expenseChange===null)return
  const span=Number(s.previousEnd.slice(-2))
  const caption=document.createElement('small')
  caption.textContent=s.expenseChange===null&&s.incomeChange===null?'Belum ada pembanding bulan lalu':
    'Dibanding bulan lalu · tanggal '+(span===1?'1':'1–'+span)
  root.append(spark('Pengeluaran',s.bars,s.expenseChange,s.start),spark('Pemasukan',s.incomeBars,s.incomeChange,s.start),caption)
  if(!s.expense)return
  const list=document.createElement('ul')
  list.setAttribute('aria-label','Kategori pengeluaran bulan ini')
  const categories=new Map(data.categories.map(c=>[c.id,c]))
  list.innerHTML=s.distribution.map(([key,amount])=>{
    const category=categories.get(key)
    const label=key==='fee'?'Biaya admin':category?.name||'Lainnya'
    const pct=percentage(amount,s.expense)
    return '<li><i style="background:'+esc(category?.color||'var(--ink)')+'"></i>'+esc(label)+
      ' <span>'+(pct?pct.toLocaleString('id-ID'):'&lt;0,1')+'%</span></li>'
  }).join('')
  root.append(list)
}

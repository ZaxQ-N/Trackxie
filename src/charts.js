import {insights} from './insights.js'
import {rp,esc,dateLabel,symbol} from './ui.js'

export function charts(root,data,period){
  const s=insights(data,period)
  if(!s.income&&!s.expense){root.innerHTML='<div class="blank">'+symbol('insights')+'<p>Belum ada pemasukan atau pengeluaran di periode ini.</p></div>';return}
  const name=key=>key==='fee'?'Biaya admin':data.categories.find(c=>c.id===key)?.name||'Lainnya'
  const metric=(label,value)=>'<div><small>'+label+'</small><b>'+value+'</b></div>'
  let html='<div class="metrics">'+metric('Pemasukan',rp(s.income))+metric('Pengeluaran',rp(s.expense))+metric('Rata-rata per hari',rp(s.average))+'</div>'
  if(s.before>0n)html+='<p>Pengeluaran '+dateLabel(s.prior)+' sampai '+dateLabel(s.previousEnd)+' · '+rp(s.before)+'</p>'
  if(!s.expense){root.innerHTML=html+'<p>Belum ada pengeluaran.</p>';return}
  const max=s.bars.reduce((a,b)=>a>b?a:b)
  const bars=s.bars.map((value,i)=>{
    const label=period==='year'?new Intl.DateTimeFormat('id-ID',{month:'short',timeZone:'UTC'}).format(new Date(Date.UTC(2024,i))):
      dateLabel(new Date(Date.parse(s.start)+i*86400000).toISOString().slice(0,10))
    const title=label+' · '+rp(value)
    return '<li><div style="--delay:'+Math.round(70+180*i/s.bars.length)+'ms;height:'+Number(value*1000n/max)/10+'%"></div><span>'+title+'</span></li>'
  }).join('')
  const last=s.bars.length-1
  html+='<div class="graphs"><div><h2>Pengeluaran '+(period==='year'?'per bulan':'per hari')+'</h2><div class="plot"><ol class="bars" aria-hidden="true">'+bars+'</ol><input type="range" aria-label="Telusuri pengeluaran" min="0" max="'+last+'" value="'+last+'"></div><div class="split"><small>'+dateLabel(s.start)+'</small><small>Hari ini</small></div></div>'
  let offset=0,arcs='',labels=''
  for(const [key,value] of s.distribution){
    const color=data.categories.find(c=>c.id===key)?.color|| (key==='fee'?'#ebb552':'#1c322d')
    const portion=Number(value*1000000n/s.expense)/10000
    arcs+='<circle cx="60" cy="60" r="46" pathLength="100" stroke="'+color+'" stroke-dasharray="'+portion+' '+(100-portion)+'" stroke-dashoffset="'+(-offset)+'"/>'
    offset+=portion
    labels+='<div class="split"><span><i style="background:'+color+'"></i>'+esc(name(key))+'</span><b>'+rp(value)+'</b></div>'
  }
  const [top,amount]=s.distribution[0]
  const percent=Number(amount*1000n/s.expense)/10
  html+='<div><h2>Per kategori</h2><div class="distribution"><svg viewBox="0 0 120 120" width="124" height="124" fill="none" stroke-width="21" aria-hidden="true">'+arcs+'</svg><p>Pengeluaran terbesar<b>'+esc(name(top))+'</b><span>'+percent.toLocaleString('id-ID')+'%</span></p></div>'+labels+'</div></div>'
  root.innerHTML=html+(s.message?'<p>'+esc(s.message)+'</p>':'')
  const range=root.querySelector('input'),columns=root.querySelectorAll('li')
  function highlight(){
    const current=columns[range.valueAsNumber]
    for(const column of columns)column.classList.toggle('selected',column===current)
    range.setAttribute('aria-valuetext',current.textContent)
  }
  range.oninput=highlight
  range.onpointermove=e=>{
    if(e.pointerType!=='mouse'||e.buttons)return
    range.value=Math.floor(e.offsetX/range.clientWidth*columns.length)
    highlight()
  }
  highlight()
}

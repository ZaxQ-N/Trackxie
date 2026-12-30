import gopay from '../gopay.png'
import bni from '../bni.jpg'

const logos={gopay,bni}
export const $=id=>document.getElementById(id)
export const esc=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
const number=new Intl.NumberFormat('id-ID')
const date=new Intl.DateTimeFormat('id-ID',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})
export const dateLabel=day=>date.format(new Date(day))
export const rp=n=>(n<0?'−Rp':'Rp')+number.format(n<0?-n:n)
export function options(select,list,first,value=select.value){
  select.replaceChildren()
  if(first)select.add(new Option(first,''))
  for(const row of list)select.add(new Option(row.name,row.id))
  if([...select.options].some(option=>option.value===value))select.value=value
}
const paths={
  voice:'M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0ZM5 10v1a7 7 0 0 0 14 0v-1M12 18v4M8 22h8',
  camera:'M3 7h5l2-3h4l2 3h5v13H3ZM16 13a4 4 0 1 1-8 0a4 4 0 1 1 8 0',
  loan:'M3 7H20L16 3M21 17H4L8 21M7 12H17',
  income:'M19 5L5 19M5 7V19H17',
  expense:'M5 19L19 5M7 5H19V17',
  search:'M17 10A7 7 0 1 1 3 10A7 7 0 0 1 17 10M15 15L21 21',
  receipt:'M5 3H19V21L15 18L12 21L9 18L5 21ZM9 8H15M9 12H14',
  export:'M12 3V15M6 9L12 15L18 9M4 15V20H20V15',
  restore:'M3 4V10H9M3 10A9 9 0 1 1 4 17M12 7V12L16 14',
  backup:'M7 18H6A5 5 0 1 1 6 8A7 7 0 0 1 19 10A4 4 0 0 1 18 18H17M12 11V21M8 17L12 21L16 17',
  logout:'M10 4H4V20H10M9 12H21M16 7L21 12L16 17',
  add:'M12 3V21M3 12H21',
  edit:'M4 16L16 4L20 8L8 20H4ZM13 7L17 11M12 20H21',
  tune:'M3 7H8M12 7H21M3 17H13M17 17H21M12 7A2 2 0 1 1 8 7A2 2 0 1 1 12 7M17 17A2 2 0 1 1 13 17A2 2 0 1 1 17 17',
  next:'M9 5L16 12L9 19',
  up:'M5 11L12 4L19 11M12 4V20',
  eye:'M2 12Q12 -3 22 12Q12 27 2 12Z M15 12A3 3 0 1 1 9 12A3 3 0 1 1 15 12',
  cash:'M2 5H22V19H2Z M15 12A3 3 0 1 1 9 12A3 3 0 1 1 15 12',
  bank:'M2 9L12 3L22 9Z M5 11V18M12 11V18M19 11V18M2 21H22',
  wallet:'M20 7H3L16 3V7M3 7V20H21V7M21 12H15V16H21',
  book:'M12 6L3 4V19L12 21L21 19V4L12 6V21',
  food:'M4 3V10H10V3M7 3V21M19 21V3Q14 6 15 13H19',
  bus:'M4 4H20V19H4ZM4 13H20M8 16H9M15 16H16M7 19V22M17 19V22',
  bag:'M4 8H20L21 21H3ZM8 11V6A4 4 0 0 1 16 6V11',
  phone:'M6 2H18V22H6ZM10 18H14',
  dashboard:'M3 11L12 3L21 11V21H14V14H10V21H3Z',
  activity:'M4 5H20M4 12H20M4 19H15',
  insights:'M4 20V12H7V20ZM11 20V4H14V20ZM18 20V8H21V20Z',
  settings:'M16 7A4 4 0 1 1 8 7A4 4 0 1 1 16 7M4 21A8 7 0 0 1 20 21Z',
  transfer:'M3 8H21L16 3M21 16H3L8 21'
}
export function symbol(name){
  return '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><path d="'+(paths[name]||paths.wallet)+'"/></svg>'
}
export function badge(item){
  if(Object.hasOwn(logos,item.icon))return '<img class="badge brand" alt="" src="'+logos[item.icon]+'" style="outline-color:'+esc(item.color||'#1c322d1a')+'">'
  const rgb=item.color.slice(1).match(/../g).map(x=>parseInt(x,16)/255)
  const light=rgb.reduce((s,c,i)=>s+[.2126,.7152,.0722][i]*(c<=.04045?c/12.92:((c+.055)/1.055)**2.4),0)
  return '<span class="badge" style="background:'+esc(item.color)+';color:'+(light>.179?'black':'white')+'">'+symbol(item.icon)+'</span>'
}
export function meter(percent){
  return '<div class="bar" aria-hidden="true"><div style="width:'+Math.min(100,Math.max(0,percent))+'%"></div></div>'
}
export function download(filename,text){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([text],{type:filename.endsWith('.csv')?'text/csv':'application/json'}))
  a.download=filename
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),10000)
}

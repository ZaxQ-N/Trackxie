import {db,openBook,commit,clearBook,sync,recover,onLocalChange} from './store.js'
import {summary,outgoing,validEntry,today,principal,isLoan,loanNames,delta} from './ledger.js'
import {balances,brands,daily,filterEntries,quick,loanBook,maximum,topUp,topUpAmount,topUpPrefix} from './finance.js'
import {renderLoans,renderLoanSummary,loanEditor} from './loans.js'
import {change,backup,csv} from './changes.js'
import {lists,manage} from './manage.js'
import {spokenPhrase} from './voice.js'
import {clearDashboard,countTo,trends} from './dashboard.js'
import {$,rp,symbol,options,esc,badge,meter,dateLabel,download} from './ui.js'

if('virtualKeyboard' in navigator)document.querySelector('meta[name=viewport]').content+=',interactive-widget=resizes-content'
const form=$('entry'), modal=$('editor'), {amount,day,memo}=form.elements
const filter=$('filter')
const names={opening:'Saldo awal',income:'Catat pemasukan',expense:'Catat pengeluaran',gopay:'Pembayaran GoPay',transfer:'Transfer',...loanNames}
let loans=new Map()
let user,channel,book,data,items=[],limit=10,renderedDay,view='dashboard',masked=false
let previous,kind,id,scanController,saving=false,syncing,again=false,toastTimer,sessionId=0
let toppingUp=false
let expires=Infinity,expiryTimer,unconfirmed=false
const privacyKey=()=>'trackxie.privacy.'+user.id
const money=n=>masked?'••••':rp(n)
const tabs=[...document.querySelectorAll('[data-view]')]
const nav=$('tabs'),pill=$('tabIndicator')
const main=document.querySelector('main'),backTop=$('backTop')
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)')
let gesture=null,dragged=false
const find=(table,key)=>data[table].find(r=>r.id===key)
const mainWallet=()=>data.wallets.find(w=>w.main)
const suggest=(edit=true)=>{if(edit&&readOnly()){toast('Catatan hanya bisa dibaca saat ini.');return false}if(masked){toast('Matikan mode privasi untuk melanjutkan.');return false}return true}
function toast(message,undo){
  clearTimeout(toastTimer)
  $('toast').hidden=false
  $('toast').firstChild.textContent=message
  $('undo').hidden=!undo
  $('undo').onclick=async()=>{
    if(!suggest())return
    try{await undo()}catch{toast('Data berubah. Periksa aktivitas.')}
  }
  toastTimer=setTimeout(()=>$('toast').hidden=true,undo?5000:2800)
}

function moveIndicator(button=nav.querySelector('[aria-current]'),first=false){
  const column=String([...nav.children].indexOf(button)+1)
  if(pill.style.gridColumnStart===column&&!pill.style.transform)return
  const from=pill.getBoundingClientRect()
  pill.getAnimations().forEach(animation=>animation.cancel())
  pill.style.transform=''
  pill.style.gridColumnStart=column
  if(first||nav.hidden||reducedMotion.matches)return
  const to=pill.getBoundingClientRect()
  const dx=from.left-to.left+(from.width-to.width)/2
  pill.animate([
    {transform:`translateX(${dx}px) scaleX(${from.width/to.width})`},
    {transform:`translateX(${dx*.48}px) scale(1.16,.94)`,offset:.5},
    {transform:'translateX(0) scale(1)'}
  ],{duration:410,easing:'cubic-bezier(.24,.72,.24,1)'})
}

nav.onpointerover=e=>{
  if(e.pointerType==='mouse'&&!e.buttons&&!gesture)
    moveIndicator(e.target.closest('[data-view]')||undefined)
}
nav.onpointerleave=e=>{
  if(e.pointerType==='mouse'&&!gesture)moveIndicator()
}
nav.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0||gesture)return
  dragged=false
  const button=e.target.closest('[data-view]')
  if(!button)return
  button.setPointerCapture(e.pointerId)
  gesture={id:e.pointerId,x:e.clientX,left:button.offsetLeft}
}
nav.onpointermove=e=>{
  if(e.pointerId!==gesture?.id)return
  const dx=e.clientX-gesture.x
  if(!dragged){
    if(Math.abs(dx)<6)return
    dragged=true
    pill.getAnimations().forEach(animation=>animation.cancel())
  }
  const left=Math.max(tabs[0].offsetLeft,Math.min(tabs.at(-1).offsetLeft,gesture.left+dx))
  pill.style.transform=`translateX(${left-pill.offsetLeft}px)`
}
nav.onpointerup=nav.onpointercancel=nav.onlostpointercapture=e=>{
  if(e.pointerId!==gesture?.id)return
  gesture=null
  if(!dragged)return
  const target=e.type==='pointerup'&&document.elementFromPoint(e.clientX,e.clientY)?.closest('#tabs [data-view]')
  if(target&&!target.hasAttribute('aria-current'))show(target.dataset.view)
  else moveIndicator()
}
// Pointer capture can send a click to the starting tab after a drag.
nav.addEventListener('click',e=>{
  if(dragged&&e.detail)e.stopPropagation()
},true)

function show(page,anchor,first=false){
  if($('undo').hidden)$('toast').hidden=true
  const token=sessionId
  for(const button of tabs){
    const current=button.dataset.view===page
    if(current){
      button.setAttribute('aria-current','page')
      moveIndicator(button,first)
    }
    else button.removeAttribute('aria-current')
  }
  function update(){
    // A skipped transition can still run its callback after another tap or logout.
    if(token!==sessionId||nav.querySelector('[aria-current]')?.dataset.view!==page)return
    view=page
    for(const button of tabs)$(button.dataset.view).hidden=button.dataset.view!==page
    render(null,first)
    if(anchor)$(anchor).scrollIntoView()
    else window.scrollTo(0,0)
  }
  if(first||page===view||anchor||reducedMotion.matches||!main.startViewTransition){
    main.activeViewTransition?.skipTransition()
    return update()
  }
  main.startViewTransition(update).ready.catch(()=>{})
}
backTop.innerHTML=symbol('up')
function focusCurrentTab(){
  nav.querySelector('[aria-current]')?.focus({preventScroll:true})
}
new IntersectionObserver(([header])=>{
  if(header.isIntersecting&&document.activeElement===backTop)focusCurrentTab()
  backTop.hidden=header.isIntersecting
},{rootMargin:'240px 0px 0px'}).observe(document.querySelector('header'))
backTop.onclick=()=>{
  focusCurrentTab()
  window.scrollTo({top:0,behavior:reducedMotion.matches?'instant':'smooth'})
}
for(const button of tabs){
  button.insertAdjacentHTML('afterbegin',symbol(button.dataset.view))
  button.onclick=()=>show(button.dataset.view)
}
$('privacy').innerHTML=symbol('eye')
$('add').innerHTML=symbol('add')
$('budgetLink').insertAdjacentHTML('afterbegin',symbol('tune'))
$('all').insertAdjacentHTML('beforeend',symbol('next'))
for(const [id,icon] of Object.entries({income:'income',expense:'expense',in:'income',out:'expense',transfer:'transfer',receipt:'receipt',plan:'tune',export:'export',backup:'backup',restore:'restore',logout:'logout',empty:'activity'})){
  $(id).insertAdjacentHTML('afterbegin',symbol(icon))
}
filter.querySelector('.search').insertAdjacentHTML('afterbegin',symbol('search'))
filter.querySelector('summary').insertAdjacentHTML('afterbegin',symbol('tune'))
$('closeActions').innerHTML=symbol('add')
$('walletLink').onclick=()=>show('settings','wallets')
$('loanSummary').onclick=()=>show('settings','loans')
$('loan').insertAdjacentHTML('afterbegin',symbol('loan'))
$('newLoan').insertAdjacentHTML('afterbegin',symbol('add'))
$('loan').onclick=$('newLoan').onclick=()=>edit('borrow')
$('all').onclick=()=>{filter.reset();show('activity')}
$('budgetLink').onclick=$('plan').onclick=()=>open('budgets',data.budgets[0])
$('period').onchange=()=>render()
$('privacy').onclick=$('mask').onclick=()=>{
  main.activeViewTransition?.skipTransition()
  masked=!masked
  if(masked)clearDashboard()
  localStorage.setItem(privacyKey(),String(masked))
  render()
}
function open(table,row){
  if(!suggest())return
  const owner=user.id
  const original=book
  const token=sessionId
  manage(table,row,{data,owner,active:()=>token===sessionId,write:changes=>write(changes,owner,table==='restore'?original:null),edit})
}

function render(changed,first=false){
  if(!data)return
  renderedDay=today()
  $('month').textContent=new Intl.DateTimeFormat('id-ID',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(renderedDay))
  $('privacy').setAttribute('aria-pressed',String(masked))
  $('privacy').setAttribute('aria-label',masked?'Tampilkan nominal':'Sembunyikan nominal')
  $('mask').innerHTML=symbol('eye')+(masked?'Matikan privasi':'Mode privasi')
  loans=loanBook(items,renderedDay)
  if(view==='settings'){
    renderLoans(loans,money,edit)
    lists(data,balances(data),masked,open)
    updateControls()
    return
  }
  if(view==='insights'){
    const current=data
    $('analysis').textContent=masked?'Nominal disembunyikan.':'Memuat statistik…'
    if(!masked)import('./charts.js').then(({charts})=>{
      if(view==='insights'&&data===current&&!masked)charts($('analysis'),data,$('period').value)
    }).catch(()=>{$('analysis').textContent='Statistik belum tersedia. Buka kembali saat terhubung.'})
    return
  }
  if(view==='activity'){
    options(filter.elements.wallet,data.wallets,'Semua')
    options(filter.elements.category,[...data.categories,{id:'other',name:'Lainnya'}],'Semua')
    return activity()
  }
  const sums=balances(data)
  renderLoanSummary(loans,money)
  const budget=daily(data,renderedDay,sums)
  $('daily').innerHTML=masked?'••••':!budget?'Pilih tanggal uang saku berikutnya.':budget.ended?'Periode selesai. Atur tanggal berikutnya.':
    '<b>'+(budget.left<0n?'Lebih '+rp(-budget.left):rp(budget.left)+' tersisa')+'</b>'+meter(budget.percent)+
    '<small>'+budget.state+' · '+rp(budget.budget)+' per hari · '+budget.count+' hari</small>'
  const month=renderedDay.slice(0,7)
  const {total,income,expense,net,percent}=summary(items,month)
  if(!masked)trends(data,renderedDay)
  for(const [key,value] of Object.entries({total,net,spent:expense,earned:income})){
    const el=$(key)
    if(masked){el.textContent=money(value);continue}
    if(countTo(el,value,!reducedMotion.matches)&&!first){
      el.style.setProperty('--offset',key==='spent'?'-12px':'12px')
      el.classList.add('updated')
      el.onanimationend=()=>el.classList.remove('updated')
    }
  }
  $('share').hidden=masked
  $('share').style.scale=percent/100+' 1'
  const wallet=mainWallet()
  const logos=Object.keys(brands).filter(icon=>data.wallets.some(w=>!w.archived&&w.icon===icon))
  $('walletLink').innerHTML=(logos.length?'<span class="wallet-logos">'+logos.map(icon=>badge({icon})).join('')+'</span>':symbol('wallet'))+'Dompet'
  const start=items.find(row=>row.kind==='opening'&&row.wallet===wallet.id)
  $('opening').innerHTML=symbol('edit')+(start?'Saldo awal '+money(start.amount):'Atur saldo awal')
  $('opening').onclick=()=>edit('opening',start,{wallet:wallet.id})
  $('empty').hidden=items.length>0
  $('rows').replaceChildren()
  appendRows($('rows'),items,5,changed,first)
  updateControls()
}

function appendRows(rows,list,count,changed,first){
  const end=Math.min(count,list.length)
  for(let index=rows.childElementCount;index<end;index++){
    const row=list[index]
    const button=document.createElement('button')
    button.className='row'
    if(row.id===changed)button.classList.add('new')
    else if(first&&index<5){
      button.classList.add('first')
      button.style.setProperty('--delay',180+index*36+'ms')
    }
    const wallet=find('wallets',row.wallet)
    if(isLoan(row.kind)){
      const parent=loans.get(row.loan_id??row.id)
      const sign=delta(row)<0n?'−':'+'
      const detail=[dateLabel(row.day),wallet.name,row.historical?'Sudah masuk saldo':parent.status]
      if(row.memo!==loanNames[row.kind])detail.push(row.memo)
      button.innerHTML=symbol('loan')+'<div><span>'+loanNames[row.kind]+' · '+esc(parent.row.person)+'</span><time datetime="'+row.day+'">'+esc(detail.join(' · '))+'</time></div><b>'+(row.historical?'':sign)+money(row.amount)+'</b>'
      button.disabled=readOnly()
      button.onclick=()=>edit(row.kind,row)
      rows.append(button)
      continue
    }
    const category=find('categories',row.category)
    const transfer=row.kind==='transfer'
    const source=wallet.name+(transfer?' ke '+find('wallets',row.destination).name:row.kind==='opening'?'':(row.kind==='gopay'?' · GoPay':'')+' · '+(category?.name||'Lainnya'))
    const sign=outgoing(row.kind)?'−':row.kind==='income'?'+':''
    const icon=brands[wallet.icon]?badge(wallet):transfer?symbol('transfer'):badge(category||wallet)
    button.innerHTML=icon+'<div><span>'+esc(row.memo)+'</span><time datetime="'+row.day+'">'+dateLabel(row.day)+' · '+esc(source)+'</time></div><b class="'+(row.kind==='income'?'in':'')+'">'+sign+money(row.amount)+(row.fee?'<small>Biaya '+money(row.fee)+'</small>':'')+'</b>'
    button.disabled=readOnly()
    button.onclick=()=>edit(row.kind,row)
    rows.append(button)
  }
}
let matches=[],debounce
function activity(){
  if(!data||view!=='activity')return
  limit=10
  const values=Object.fromEntries(new FormData(filter))
  const error=values.until&&values.from>values.until?'Tanggal akhir tidak boleh sebelum tanggal awal.':''
  filter.elements.until.setCustomValidity(error)
  matches=error?[]:filterEntries(items,values)
  const count=$('count'),label=matches.length+' transaksi'
  if(count.textContent!==label)count.textContent=label
  $('results').textContent=error||(matches.length?'':items.length?'Tidak ada transaksi yang cocok.':'Belum ada transaksi. Tekan + untuk mencatat.')
  appendRows($('results'),matches,limit)
  $('more').hidden=matches.length<=limit
}
filter.oninput=e=>{
  clearTimeout(debounce)
  if(e.target.name==='search')debounce=setTimeout(activity,180)
  else activity()
}
filter.onreset=()=>setTimeout(activity,0)
filter.onsubmit=e=>{e.preventDefault();activity()}
$('more').onclick=()=>{
  const index=limit
  limit+=10
  appendRows($('results'),matches,limit)
  $('more').hidden=matches.length<=limit
  $('results').children[index]?.focus()
}
const phrase=$('phrase')
const Speech=window.SpeechRecognition||window.webkitSpeechRecognition
const voice=$('voice')
voice.innerHTML=symbol('voice')
voice.hidden=!Speech||!window.isSecureContext
let listening
function stopVoice(message=''){
  const current=listening
  listening=null
  voice.setAttribute('aria-pressed','false')
  $('voiceStatus').textContent=message
  current?.abort()
}
voice.onclick=()=>{
  if(listening)return stopVoice()
  if(!suggest()||!confirm('Browser bisa mengirim suara ke layanan pengenal ucapan. Trackxie tidak menyimpan rekaman. Mulai mendengarkan?'))return
  const retry='Suara belum terbaca. Coba lagi atau ketik transaksi.'
  clearPhraseError()
  try{
    const mic=listening=new Speech()
    mic.lang='id-ID'
    mic.onresult=e=>{
      if(listening!==mic||!e.results[0]?.isFinal)return
      stopVoice()
      if(!$('actions').open||document.hidden||readOnly()||masked)return
      const text=e.results[0][0].transcript
      try{
        phrase.value=spokenPhrase(text)
        $('quick').requestSubmit()
      }catch(error){
        if(text.length<=phrase.maxLength)phrase.value=text
        $('parseError').textContent=error.message
      }
    }
    mic.onerror=e=>{
      if(listening===mic)stopVoice(['not-allowed','service-not-allowed'].includes(e.error)?
        'Mikrofon tidak diizinkan. Cek izin browser atau ketik transaksi.':retry)
    }
    mic.onend=()=>{if(listening===mic)stopVoice(retry)}
    voice.setAttribute('aria-pressed','true')
    $('voiceStatus').textContent='Mendengarkan… Ketuk mikrofon lagi untuk batal.'
    mic.start()
  }catch{stopVoice(retry)}
}
$('actions').onclose=()=>stopVoice()
function clearPhraseError(){
  stopVoice()
  $('parseError').textContent=''
  phrase.removeAttribute('aria-invalid')
  phrase.removeAttribute('aria-describedby')
}
phrase.oninput=$('quick').onreset=clearPhraseError
$('add').onclick=()=>{
  if(!suggest())return
  $('quick').reset()
  $('actions').showModal()
}
$('closeActions').onclick=()=>$('actions').close()
$('quick').onsubmit=e=>{
  e.preventDefault()
  stopVoice()
  try{
    const parsed=quick(phrase.value,data)
    edit(parsed.kind,null,parsed)
  }catch(error){
    $('parseError').textContent=error.message
    phrase.setAttribute('aria-invalid','true')
    phrase.setAttribute('aria-describedby','parseError')
  }
}
$('income').onclick=$('in').onclick=()=>edit('income')
$('expense').onclick=$('out').onclick=()=>edit('expense')
$('receipt').onclick=()=>edit('expense',null,{receipt:true})
const acceptedImages=$('file').accept
const mobile=/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1
$('camera').hidden=!(mobile&&(navigator.standalone||matchMedia('(display-mode: standalone)').matches))
$('camera').insertAdjacentHTML('afterbegin',symbol('camera'))
$('camera').onclick=()=>edit('expense',null,{receipt:true,camera:true})
$('transfer').onclick=()=>edit('transfer')
$('shortcuts').onclick=e=>{
  if(e.target.dataset.amount){
    amount.value=e.target.dataset.amount
    previewTopUp()
  }
}

function previewTopUp(){
  $('amountLabel').textContent=toppingUp?'Total dibayar (Rp)':'Nominal (Rp)'
  if(!toppingUp){$('topUpNote').textContent='';return}
  const fields=form.elements
  const target=find('wallets',fields.destination.value)
  const fee=Number(fields.fee.value)
  $('topUpNote').textContent=!target?'Pilih dompet tujuan.':
    !amount.value?'Masukkan total yang dibayar, termasuk admin.':
    !amount.validity.valid||!fields.fee.validity.valid?'Periksa total dan biaya admin.':
    fee>=amount.valueAsNumber?'Total top up harus lebih besar dari biaya admin.':
    target.name+' menerima '+rp(amount.valueAsNumber-fee)+'. Hanya biaya admin yang dihitung sebagai pengeluaran.'
}
amount.oninput=form.elements.fee.oninput=previewTopUp

function edit(type,row,prefill={}){
  if(!suggest())return
  $('actions').close()
  previous=row
  id=row?.id??crypto.randomUUID()
  kind=type
  form.reset()
  const start=type==='opening',importing=!!prefill.receipt,transfer=type==='transfer',loan=isLoan(type)
  const fields=form.elements
  const wallets=data.wallets.filter(w=>!w.archived||row?.wallet===w.id||row?.destination===w.id)
  const source=row?.wallet??prefill.wallet??mainWallet().id
  options(fields.wallet,wallets,'Pilih dompet',source)
  fields.wallet.disabled=start
  $('toLabel').hidden=$('feeLabel').hidden=!transfer
  fields.destination.required=transfer
  fields.fee.disabled=!transfer
  fields.fee.value=(row?.fee??prefill.fee)||''
  const updateDestination=()=>options(fields.destination,wallets.filter(w=>w.id!==fields.wallet.value),'Pilih tujuan',fields.destination.value)
  const walletIcons=()=>{
    for(const [id,field] of [['fromIcon',fields.wallet],['toIcon',fields.destination]]){
      $(id).innerHTML=field.value?badge(find('wallets',field.value)):''
    }
  }
  fields.wallet.onchange=()=>{updateDestination();walletIcons();previewTopUp()}
  fields.destination.onchange=()=>{walletIcons();previewTopUp()}
  updateDestination()
  fields.destination.value=row?.destination??prefill.destination??''
  walletIcons()
  $('categoryLabel').hidden=transfer||start||loan
  $('kindLabel').hidden=loan||transfer||!prefill.kind
  fields.kind.value=type
  function updateKind(){
    kind=fields.kind.value||type
    const categories=data.categories.filter(c=>(!c.archived||row?.category===c.id)&&c.kind===(kind==='income'?'income':'expense'))
    options(fields.category,categories,'Lainnya',row?.category||prefill.category||'')
    $('caption').textContent=importing?'Impor bukti pembayaran':row?'Ubah catatan':names[kind]
    $('what').textContent=loan?'Keterangan (opsional)':transfer?'Keterangan':outgoing(kind)?'Untuk apa?':'Sumber pemasukan'
  }
  fields.kind.onchange=updateKind
  updateKind()
  $('note').textContent=start?'Saldo dompet sebelum transaksi pertama. Tidak dihitung sebagai pemasukan.':
    transfer&&wallets.length<2?'Tambahkan dompet kedua di Profil.':
    source===''?'Dompet belum dikenali. Pilih dompet yang sesuai.':
    importing?'Gambar dibaca di perangkat ini. Hanya rincian yang kamu simpan yang masuk ke catatan.':''
  $('problem').textContent=$('ocr').textContent=''
  $('upload').hidden=!importing
  $('file').accept=prefill.camera?'image/*':acceptedImages
  if(prefill.camera)$('file').setAttribute('capture','environment')
  else $('file').removeAttribute('capture')
  $('file').required=importing
  $('file').disabled=!importing
  $('fields').disabled=importing
  $('save').disabled=importing
  $('remove').hidden=!row
  amount.min=start?0:1
  amount.max=maximum
  day.min='1900-01-01'
  amount.value=row?.amount??prefill.amount??''
  day.max=today()
  day.value=row?.day??prefill.day??(importing?'':today())
  $('description').hidden=start
  memo.value=row?.memo??prefill.memo??(start?'Saldo awal':transfer?'Transfer':'')
  memo.required=!loan
  toppingUp=transfer&&topUpPrefix.test(memo.value)
  if(toppingUp){
    amount.value=amount.valueAsNumber+Number(fields.fee.value)
    if(!row)$('caption').textContent='Top up'
  }
  memo.setCustomValidity('')
  memo.oninput=null
  previewTopUp()
  if(!row&&!transfer&&!loan&&!start){
    memo.oninput=()=>{
      let top
      memo.setCustomValidity('')
      $('problem').textContent=''
      try{if(outgoing(kind))top=topUp(memo.value,data)}
      catch(error){
        memo.setCustomValidity(error.message)
        $('problem').textContent=error.message
      }
      toppingUp=!!top
      if(!importing)$('caption').textContent=top?'Top up':names[kind]
      $('categoryLabel').hidden=fields.destination.required=!!top
      $('toLabel').hidden=$('feeLabel').hidden=fields.fee.disabled=!top
      if(top){
        if(top.gross)amount.value=top.gross
        if(top.fee!==undefined)fields.fee.value=top.fee
        if(top.wallet)fields.wallet.value=top.wallet
        if(fields.wallet.value===top.destination)fields.wallet.value=''
        updateDestination()
        fields.destination.value=top.destination
        walletIcons()
      }else fields.fee.value=''
      previewTopUp()
    }
    fields.kind.onchange=()=>{updateKind();memo.oninput()}
  }
  $('loanFields').hidden=$('loanTerms').hidden=!loan
  for(const el of [$('person'),$('reference'),$('due')])el.disabled=!loan
  if(loan)loanEditor(loans,type,row,prefill,edit)
  modal.showModal()
  modal.scrollTop=0
  if(prefill.camera)$('file').click()
}
$('cancel').onclick=()=>modal.close()
modal.oncancel=e=>{if(saving)e.preventDefault()}
modal.onclose=()=>scanController?.abort()
$('file').onchange=async()=>{
  scanController?.abort()
  scanController=new AbortController()
  const {signal}=scanController
  const file=$('file').files[0]
  $('fields').disabled=$('save').disabled=true
  const fields=form.elements
  kind='expense'
  fields.category.value=''
  fields.wallet.value=mainWallet().id
  fields.wallet.onchange()
  amount.value=day.value=memo.value=$('problem').textContent=$('ocr').textContent=''
  memo.oninput()
  if(!file)return
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>10485760){
    $('problem').textContent='Pilih JPG, PNG, atau WebP hingga 10 MB.'
    return
  }
  $('ocr').textContent='Membaca bukti pembayaran…'
  try{
    const {scan}=await import('./ocr.js')
    if(signal.aborted)return
    const result=await scan(file,signal,data.wallets)
    if(signal.aborted)return
    if(result.blocked){
      $('problem').textContent='Transaksi gagal, dibatalkan, atau belum selesai. Pilih bukti pembayaran berhasil.'
      return
    }
    kind=result.provider==='gopay'?'gopay':'expense'
    fields.wallet.value=result.wallet
    fields.wallet.onchange()
    const category=data.categories.find(c=>!c.archived&&c.kind==='expense'&&c.name.toLowerCase()===result.category.toLowerCase())
    fields.category.value=category?.id||''
    amount.value=result.amount
    day.value=result.day<=today()?result.day:''
    memo.value=result.memo
    memo.oninput()
    if(toppingUp&&result.fee){
      fields.fee.value=result.fee
      previewTopUp()
    }
    const missing=[!amount.value&&'nominal',!day.value&&'tanggal',!fields.wallet.value&&'dompet',!memo.value&&'keterangan'].filter(Boolean)
    const message=missing.length?'Lengkapi '+missing.join(', ')+'.':'Periksa nominal, tanggal dan dompet sebelum menyimpan.'
    $('ocr').textContent=(result.fee?'Biaya terdeteksi '+rp(result.fee)+'. Cek total akhir. ':'')+message
  }catch{
    if(signal.aborted)return
    $('ocr').textContent='Gambar belum bisa dibaca. Coba tangkapan layar yang lebih jelas atau isi rinciannya sendiri.'
  }
  $('fields').disabled=false
  updateControls()
}

function showBook(state,changed){
  const first=!book
  const update=first||book.version!==state.version||book.queue?.length!==state.queue?.length||renderedDay!==today()
  book=state
  data=state.data
  items=data.entries
  $('status').classList.remove('loading')
  $('logoutFallback').hidden=true
  $('tabs').hidden=$('privacy').hidden=false
  if(first){
    const resume=history.state?.trackxieView
    if(resume)history.replaceState({...history.state,trackxieView:null},'')
    show(tabs.some(tab=>tab.dataset.view===resume)?resume:'dashboard',null,true)
  }
  else if(update)render(changed)
}
function readOnly(){return !book||!navigator.onLine||!!book.queue?.length||!!book.pending||unconfirmed||Date.now()>=expires}
function updateControls(){
  const locked=readOnly()
  if(locked&&listening)stopVoice()
  for(const el of document.querySelectorAll('#add,#opening,#budgetLink,#expense,#income,#plan,#restore,#lists button,.row,#undo,#newLoan'))el.disabled=locked
  for(const id of ['inputs','fields','upload','quick'])$(id).inert=locked
  for(const el of document.querySelectorAll('#actions nav button,#confirm,#remove'))el.disabled=locked||saving
  $('save').disabled=locked||saving||$('fields').disabled
  for(const el of document.querySelectorAll('#conflict button[value]:not([value=""]),#resolve'))el.disabled=!navigator.onLine
  for(const hint of document.querySelectorAll('.readonly'))hint.hidden=navigator.onLine
}
function status(error='',updating=false){
  const count=book?.queue?.length||0
  const review=book?.queue?.[0]?.interrupted
  $('resolve').textContent=review?'Tinjau perubahan':'Tinjau perubahan lama'
  const pending=book?.pending||unconfirmed
  const last=db&&book?.checked&&(!navigator.onLine||error||pending)?
    'Terakhir sinkron '+new Date(book.checked).toLocaleString('id-ID',{dateStyle:'short',timeStyle:'short'}):''
  $('status').classList.remove('loading')
  $('status').textContent=[!navigator.onLine?'Offline · Hanya bisa membaca catatan':'',review?'Catatan berubah di perangkat lain.':count?count+' perubahan versi lama belum dikonfirmasi':'',
    pending?'Penyimpanan belum dikonfirmasi. Jangan catat ulang.':'',updating?'Memperbarui catatan…':error,last].filter(Boolean).join(' · ')
  $('retry').hidden=updating||!navigator.onLine||(!error&&!pending)
  $('logoutFallback').hidden=!db||!user||!!book||!error||updating
  $('resolve').hidden=!count||!navigator.onLine
  updateControls()
}
async function refresh(){
  if(!user)return
  if(Date.now()>=expires)return verifySession()
  if(syncing){again=true;return}
  const owner=user.id,token=sessionId
  syncing=true
  if(!$('retry').hidden&&navigator.onLine)status('',true)
  const slow=setTimeout(()=>{
    if(token===sessionId&&navigator.onLine&&db)status('',true)
  },1200)
  try{
    if(!book){
      const state=await openBook(owner)
      if(token!==sessionId)return
      showBook(state)
      if(state.pending)status('',navigator.onLine)
    }
    if(!navigator.onLine){
      if(renderedDay!==today())render()
      status()
      return
    }
    const state=await sync(owner)
    if(token!==sessionId)return
    if(!state){book=null;throw Error('Catatan tidak tersedia.')}
    unconfirmed=false
    showBook(state)
    status(state.interrupted?'Catatan berubah di perangkat lain. Perubahan terakhir belum tersimpan. Periksa Aktivitas.':'')
  }catch(error){
    if(token===sessionId){
      if(error.pending)unconfirmed=true
      again=false
      if(error.damaged)book=null
      status(error.busy||error.damaged?error.message:error.name==='QuotaExceededError'?'Penyimpanan penuh. Kosongkan ruang perangkat.':
      error.message==='conflict'?'Catatan berubah di perangkat lain.':
      db?'Sinkronisasi belum berhasil. Cek jaringan atau versi database.':'Penyimpanan tidak tersedia. Periksa izin browser.')
    }
  }finally{
    clearTimeout(slow)
    if(token===sessionId){
      syncing=false
      if(again){again=false;refresh()}
    }
  }
}
$('retry').onclick=()=>user?refresh():verifySession()
function compare(conflicts,server){
  const dialog=$('conflict')
  function describe(row){
    if(!row)return 'Dihapus'
    if(row.amount!==undefined){
      const names=[row.wallet,row.destination,row.category].map(id=>[...server.wallets,...server.categories,...data.wallets,...data.categories].find(r=>r.id===id)?.name)
      return [loanNames[row.kind],row.person,row.memo,rp(row.amount),dateLabel(row.day),row.due&&dateLabel(row.due),row.historical?'Sudah masuk saldo':'',...names,row.fee?'Biaya '+rp(row.fee):''].filter(Boolean).join(' · ')
    }
    if(row.payday)return [{week:'Mingguan',month:'Bulanan',custom:'Tanggal pilihan'}[row.period],dateLabel(row.payday),'Cadangan '+rp(row.reserve),row.include_income?'Termasuk pemasukan hari ini':'Tanpa pemasukan hari ini'].join(' · ')
    return [row.name,row.kind,row.icon,row.color,row.main?'Utama':'',row.archived?'Arsip':''].filter(Boolean).join(' · ')
  }
  $('localCopy').textContent=conflicts.map(c=>describe(c.next)).join('\n')
  $('remoteCopy').textContent=conflicts.map(c=>describe(c.current)).join('\n')
  dialog.returnValue=''
  dialog.showModal()
  return new Promise(resolve=>{dialog.onclose=()=>resolve(dialog.returnValue)})
}

async function resolveChanges(owner,changes,original,legacyId){
  const token=sessionId
  for(;;){
    if(token!==sessionId||owner!==user?.id)return false
    try{
      const state=legacyId?await recover(owner,legacyId,changes):await commit(owner,changes,original)
      if(token!==sessionId)return false
      showBook(state,changes?.[0]?.id)
      status()
      return true
    }catch(error){
      if(token!==sessionId)return false
      if(!error.conflicts)throw error
      if(!legacyId)showBook(error.state)
      const choice=await compare(error.conflicts,error.state.data)
      if(!choice||token!==sessionId)return false
      if(choice==='server'){
        if(legacyId){
          const state=await recover(owner,legacyId,[])
          if(token!==sessionId)return false
          showBook(state)
        }
        toast('Versi server dipakai.')
        return 'server'
      }
      changes=changes.map(c=>{
        const mismatch=error.conflicts.find(m=>m.table===c.table&&m.id===c.id)
        return mismatch?{...c,before:mismatch.current}:c
      })
    }
  }
}

$('resolve').onclick=async()=>{
  if(saving||!suggest(false))return
  const owner=user.id,token=sessionId
  const op=book.queue[0]
  if(!op.interrupted&&!confirm('Terapkan perubahan lama berikutnya ke akun ini? Jika ada konflik, kamu bisa memilih versinya.'))return
  saving=true
  try{
    await resolveChanges(owner,op.changes,null,op.id)
  }catch(error){
    if(token!==sessionId)return
    if(!navigator.onLine||!confirm(error.message+' Unduh salinan lokal untuk memeriksanya?'))return
    download('trackxie-lama-'+today()+'.json',backup(data,owner))
    if(!confirm('Pastikan salinan sudah tersimpan. Lewati perubahan ini dan pertahankan versi server?'))return
    try{
      const state=await recover(owner,op.id,[])
      if(token===sessionId)showBook(state)
    }catch(e){if(token===sessionId)toast(e.message)}
  }finally{if(token===sessionId){saving=false;status()}}
}

async function write(changes,owner=user.id,original=null){
  if(user?.id!==owner||saving||readOnly())throw Error('Belum bisa menyimpan. Periksa koneksi.')
  const token=sessionId
  saving=true
  try{
    const result=await resolveChanges(owner,changes,original)
    if(token!==sessionId)return false
    if(result!==true)return result
    const removed=!original&&changes.every(c=>!c.next)
    const undo=removed?()=>write(changes.map(c=>change(c.table,c.before)),owner):null
    toast(removed?'Catatan dihapus.':db?'Tersimpan di akun.':'Tersimpan di perangkat.',undo)
    return true
  }catch(error){
    if(token!==sessionId)return false
    if(error.pending){
      unconfirmed=true
      status()
      for(const dialog of document.querySelectorAll('dialog[open]'))dialog.close()
    }
    if(db)refresh()
    throw error
  }finally{if(token===sessionId){saving=false;updateControls()}}
}
async function saveEntry(next){
  if(saving)return
  const token=sessionId
  const controls=[...form.querySelectorAll('button,input,select')].filter(el=>!el.disabled)
  controls.forEach(el=>el.disabled=true)
  $('problem').textContent=''
  $('save').textContent='Memproses…'
  try{
    const changes=[change('entries',next,previous)]
    if(!next&&principal(previous.kind)){
      for(const payment of items.filter(e=>e.loan_id===previous.id))changes.push(change('entries',null,payment))
    }
    if(await write(changes)&&token===sessionId){
      modal.close()
      const row=view==='dashboard'&&next&&$('rows').querySelector('.new')
      if(row){
        const r=row.getBoundingClientRect(),bar=nav.getBoundingClientRect()
        if(r.top<bar.bottom&&r.bottom>bar.top)window.scrollBy(0,r.bottom-bar.top+8)
      }
    }
  }catch(error){
    if(token===sessionId)$('problem').textContent=error instanceof DOMException?'Gagal menyimpan. Cek ruang penyimpanan.':error.message
  }finally{
    if(token===sessionId){
      controls.forEach(el=>el.disabled=false)
      $('save').textContent='Simpan'
      updateControls()
    }
  }
}
form.onsubmit=e=>{
  e.preventDefault()
  const fields=form.elements
  if(isLoan(kind))kind=$('loanKind').value
  const next={id,kind,amount:amount.valueAsNumber,day:day.value,memo:memo.value.trim(),
    wallet:fields.wallet.value,category:fields.category.value||null,stamp:previous?.stamp??Date.now(),
    destination:kind==='transfer'?fields.destination.value:null,fee:kind==='transfer'?Number(fields.fee.value):0}
  if(isLoan(kind)){
    next.category=null
    next.memo||=loanNames[kind]
    if(principal(kind))Object.assign(next,{person:$('person').value.trim(),due:$('due').value||null,historical:$('historical').checked})
    else next.loan_id=$('reference').value
  }
  if(!validEntry(next)||next.day>today()){
    $('problem').textContent='Cek nominal, tanggal dan keterangan.'
    return
  }
  const gross=next.amount
  if(toppingUp){
    next.fee=Number(fields.fee.value)
    try{next.amount=topUpAmount(gross,next.fee)}
    catch(error){$('problem').textContent=error.message;return}
    next.kind='transfer'
    next.category=null
    next.destination=fields.destination.value
    const target=find('wallets',next.destination)
    if(!target||next.wallet===next.destination){
      $('problem').textContent='Pilih dua dompet berbeda.'
      return
    }
    if(!previous||previous.destination!==next.destination)next.memo='Top up '+target.name
  }
  if(!previous && !$('upload').hidden && items.some(row=>row.day===next.day&&(outgoing(row.kind)&&row.amount===gross||
    toppingUp&&row.kind==='transfer'&&row.destination===next.destination&&row.amount+row.fee===gross))
    && !confirm('Ada pembayaran dengan nominal dan tanggal yang sama. Tetap simpan?'))return
  saveEntry(next)
}
$('remove').onclick=()=>{
  const linked=items.filter(e=>e.loan_id===previous.id).length
  const warning=linked?' beserta '+linked+' pembayaran terkait':''
  if(confirm('Hapus catatan “'+previous.memo+'” senilai '+rp(previous.amount)+warning+'? Saldo akan dihitung ulang.'))saveEntry(null)
}
$('restore').onclick=()=>open('restore')
$('backup').onclick=()=>{if(suggest(false))download('trackxie-'+today()+'.json',backup(data,user.id))}
$('export').onclick=()=>{if(suggest(false))download('transaksi-'+today()+'.csv',csv(data))}
const exitDialog=$('exitDialog')
function canExit(){
  if(saving){toast('Tunggu sampai penyimpanan selesai.');return false}
  if(book?.queue?.length){toast('Tinjau perubahan sebelum keluar.');return false}
  if(unconfirmed||book?.pending){
    toast('Tunggu konfirmasi penyimpanan sebelum keluar.')
    refresh()
    return false
  }
  return !!db&&!!user
}
$('logout').onclick=$('logoutFallback').onclick=()=>{
  if(canExit())exitDialog.showModal()
}
exitDialog.oncancel=e=>{if($('confirmExit').disabled)e.preventDefault()}
$('confirmExit').onclick=async()=>{
  if(!canExit()){exitDialog.close();return}
  const token=sessionId
  $('cancelExit').disabled=$('confirmExit').disabled=true
  $('confirmExit').textContent='Keluar…'
  try{
    await clearBook(user.id,true)
    if(!user)$('loginMessage').textContent='Kamu sudah keluar dari Trackxie di perangkat ini.'
  }catch(error){
    if(!user){
      $('loginMessage').textContent='Sudah keluar di perangkat ini. Server belum mengonfirmasi pencabutan sesi.'
      return
    }
    if(token!==sessionId)return
    toast(error.busy?error.message:'Belum bisa keluar. Periksa sinkronisasi lalu coba lagi.')
    book=null
    refresh()
  }finally{
    if(token===sessionId){
      exitDialog.close()
      resetExit()
    }
  }
}
function resetExit(){
  $('cancelExit').disabled=$('confirmExit').disabled=false
  $('confirmExit').textContent='Keluar'
}
async function login(google){
  const buttons=$('login').querySelectorAll('button')
  buttons.forEach(el=>el.disabled=true)
  $('loginMessage').textContent='Menghubungkan…'
  const redirectTo=location.origin+'/'
  try{
    const {error}=google ? await db.auth.signInWithOAuth({provider:'google',options:{redirectTo,queryParams:{prompt:'select_account'}}}):
      await db.auth.signInWithOtp({email:$('login').elements.email.value.trim(),options:{emailRedirectTo:redirectTo}})
    if(error)throw error
    if(!google)$('loginMessage').textContent='Cek email dan buka tautan masuk di browser yang sama.'
  }catch{$('loginMessage').textContent='Belum bisa masuk. Cek koneksi atau coba lagi sebentar lagi.'}
  finally{buttons.forEach(el=>el.disabled=false)}
}
$('google').hidden=import.meta.env.VITE_GOOGLE_LOGIN!=='true'
$('google').onclick=()=>login(true)
$('login').onsubmit=e=>{e.preventDefault();login(false)}

function session(account,locked=false){
  if(user!==undefined && user?.id===account?.id)return
  main.activeViewTransition?.skipTransition()
  sessionId++
  clearDashboard()
  toppingUp=false
  $('topUpNote').textContent=''
  memo.oninput=null
  memo.setCustomValidity('')
  if(channel)db.removeChannel(channel)
  channel=null
  if(user&&db&&!locked)clearBook(user.id).catch(()=>{})
  user=account
  scanController?.abort()
  clearTimeout(debounce)
  clearTimeout(toastTimer)
  for(const dialog of document.querySelectorAll('dialog'))dialog.close()
  resetExit()
  $('logoutFallback').hidden=true
  $('logout').hidden=!db||!user
  $('share').style.removeProperty('scale')
  $('month').textContent=''
  for(const element of document.forms)element.reset()
  for(const el of form.querySelectorAll('button,input,select'))el.disabled=false
  $('save').textContent='Simpan'
  $('back').disabled=false
  $('toast').firstChild.textContent=''
  $('manageTitle').textContent=$('caption').textContent=''
  $('back').onclick=null
  form.elements.wallet.onchange=form.elements.destination.onchange=form.elements.kind.onchange=null
  for(const key of ['inputs','rows','results','analysis','lists','localCopy','remoteCopy','daily','total','net','spent','earned','identity','loginMessage','storage','accountInfo','opening','note','ocr','problem','manageError','parseError','count','fromIcon','toIcon','walletLink'])$(key).replaceChildren()
  for(const select of document.querySelectorAll('select[name=wallet],select[name=category],select[name=destination]'))select.replaceChildren()
  for(const key of ['dashboard','activity','insights','settings','tabs','privacy','retry','resolve','toast'])$(key).hidden=true
  $('manage').onsubmit=$('inputs').onclick=$('opening').onclick=$('undo').onclick=null
  $('signin').hidden=!!user
  $('status').textContent=user?'Memuat catatan…':''
  $('status').classList.toggle('loading',!!user)
  items=[]
  loans.clear()
  for(const key of ['loanRows','loanSummary','reference','remaining'])$(key).replaceChildren()
  $('installment').onclick=$('loanKind').onchange=$('reference').onchange=null
  matches=[]
  book=data=previous=null
  syncing=again=saving=unconfirmed=false
  view='dashboard'
  if(!user)return
  masked=localStorage.getItem(privacyKey())==='true'
  $('identity').textContent=user.email||'Mode lokal'
  $('accountInfo').textContent=db?'Gunakan akun yang sama di perangkat lain.':'Data hanya tersimpan di browser ini.'
  $('storage').textContent=db?'':'Mode lokal. Data tidak otomatis pindah ke akun online.'
  refresh()
  if(db){
    const token=sessionId
    channel=db.channel('books:'+user.id)
      .on('postgres_changes',{event:'UPDATE',schema:'public',table:'books',filter:'user_id=eq.'+user.id},event=>{
        if(token===sessionId&&event.new.version!==book?.version)refresh()
      }).subscribe(state=>{
        if(token===sessionId&&state==='SUBSCRIBED')refresh()
      })
  }
}
function useSession(value){
  clearTimeout(expiryTimer)
  expires=value?.expires_at?value.expires_at*1000:Infinity
  if(value&&expires<=Date.now()){
    session(null,true)
    status('Sesi berakhir. Sambungkan internet untuk masuk kembali.')
    return
  }
  if(value)expiryTimer=setTimeout(verifySession,Math.min(expires-Date.now(),2147483647))
  session(value?.user??null)
}
async function verifySession(){
  if(!db)return
  if(user&&expires<=Date.now())session(null,true)
  const token=sessionId
  try{
    const {data,error}=await db.auth.getSession()
    if(token!==sessionId)return
    if(error)throw error
    useSession(data.session)
    if(token===sessionId&&user)refresh()
  }catch{
    if(token===sessionId)status('Sesi belum bisa diperiksa. Sambungkan internet lalu coba lagi.')
  }
}
if(!navigator.locks?.request||!crypto.randomUUID||!globalThis.AbortSignal?.timeout||!globalThis.indexedDB){
  $('status').classList.remove('loading')
  $('status').textContent='Perbarui browser dan izinkan penyimpanan situs untuk membuka Trackxie.'
}else if(db){
  db.auth.onAuthStateChange((event,value)=>{
    useSession(value)
    if(event==='INITIAL_SESSION'&&/[?#&](code|error|error_description|access_token)=/.test(location.href)){
      history.replaceState(history.state,'',location.pathname)
      if(!value)$('loginMessage').textContent='Masuk belum selesai. Coba lagi di browser yang sama.'
    }
  })
}else session({id:'local'})
onLocalChange(owner=>{
  if(user?.id===owner&&book)refresh()
})
window.addEventListener('online',()=>db?verifySession():refresh())
window.addEventListener('offline',()=>{if(user)status()})
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)stopVoice()
  else db?verifySession():refresh()
})
window.addEventListener('pageshow',event=>{if(event.persisted&&db)verifySession()})
let lastCheck=0
setInterval(()=>{
  if(document.hidden||!user||syncing)return
  if(today()!==renderedDay||db&&navigator.onLine&&(channel?.state!=='joined'||Date.now()-lastCheck>=60000)){
    lastCheck=Date.now()
    refresh()
  }
},15000)
if(import.meta.env.PROD&&'serviceWorker' in navigator){
  const sw=navigator.serviceWorker
  let controller=sw.controller,reloadTimer
  function reloadWhenReady(){
    clearTimeout(reloadTimer)
    if(document.hidden||!navigator.onLine)return
    if(saving||syncing||unconfirmed||book?.pending||book?.queue?.length||!$('toast').hidden||
      document.querySelector('dialog[open]')||document.activeElement?.closest('input,select,textarea')||
      (!$('signin').hidden&&($('login').elements.email.value||$('google').disabled))||
      /[?#&](code|error|error_description|access_token)=/.test(location.href)){
      reloadTimer=setTimeout(reloadWhenReady,1500)
      return
    }
    if(book)history.replaceState({...history.state,trackxieView:view},'')
    location.reload()
  }
  sw.addEventListener('controllerchange',()=>{
    // The first install claims the current page without changing its version.
    controller??=sw.controller
    if(sw.controller&&controller!==sw.controller)reloadWhenReady()
  })
  sw.register('/sw.js').then(reg=>{
    function checkUpdate(){
      if(document.hidden||!navigator.onLine)return
      if(sw.controller&&controller!==sw.controller)reloadWhenReady()
      else if(!reg.installing)reg.update().catch(()=>{})
    }
    document.addEventListener('visibilitychange',checkUpdate)
    window.addEventListener('online',checkUpdate)
    setInterval(checkUpdate,15*60*1000)
    const watch=()=>{
      const worker=reg.installing
      if(!worker)return
      worker.onstatechange=()=>{
        if(worker.state==='redundant'&&!reg.active)toast('Akses offline belum tersedia. Periksa ruang penyimpanan.')
      }
    }
    watch()
    reg.addEventListener('updatefound',watch)
  }).catch(()=>toast('Akses offline belum tersedia.'))
}

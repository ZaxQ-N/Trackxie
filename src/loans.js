import {principal,loanNames} from './ledger.js'
import {maximum} from './finance.js'
import {$,dateLabel,esc,options,rp,symbol} from './ui.js'

export function renderLoans(loans,money,edit){
  const list=$('loanRows')
  list.replaceChildren()
  for(const {row,left,status} of loans.values()){
    const button=document.createElement('button')
    button.className='row'
    const due=row.due&&left?' · Jatuh tempo '+dateLabel(row.due):''
    const detail=[loanNames[row.kind],dateLabel(row.day),status].join(' · ')+due
    button.innerHTML=symbol('loan')+'<div>'+esc(row.person)+'<small class="'+(status==='Terlambat'?'late':'')+'">'+detail+'</small></div><b>'+money(left)+'</b>'
    button.onclick=()=>edit(row.kind,row)
    list.append(button)
  }
}

export function renderLoanSummary(loans,money){
  const totals={borrow:0n,lend:0n}
  for(const {row,left} of loans.values())totals[row.kind]+=BigInt(left)
  const summary=$('loanSummary')
  summary.replaceChildren()
  for(const [kind,total] of Object.entries(totals)){
    if(!total)continue
    const span=document.createElement('span')
    span.textContent=loanNames[kind]+' '+money(total)
    summary.append(span)
  }
  summary.hidden=!summary.childElementCount
}

export function loanEditor(loans,type,row,prefill,edit){
  const selector=$('loanKind'),reference=$('reference')
  const {amount,day}=$('entry').elements
  selector.value=type
  selector.parentElement.hidden=selector.disabled=!!row||!!prefill.loan_id
  $('person').value=row?.person??prefill.person??''
  $('due').value=row?.due??''
  $('historical').checked=!!row?.historical
  const existing=loans.get(row?.id)
  $('installment').hidden=!existing?.left
  if(existing?.left){
    const action=type==='borrow'?'repay':'collect'
    $('installment').textContent=type==='borrow'?'Bayar cicilan atau lunasi':'Catat pembayaran masuk'
    $('installment').onclick=()=>edit(action,null,{loan_id:row.id,amount:existing.left})
  }
  function update(){
    const kind=selector.value
    const root=principal(kind)
    $('caption').textContent=(row?'Ubah · ':'')+loanNames[kind]
    $('personLabel').hidden=$('loanTerms').hidden=$('person').disabled=$('due').disabled=!root
    $('person').required=root
    $('referenceLabel').hidden=root
    reference.disabled=root||!!row
    reference.required=!root
    $('remaining').textContent=existing?existing.status+' · Sisa '+rp(existing.left):''
    amount.max=maximum
    day.min='1900-01-01'
    if(root)return
    const target=kind==='repay'?'borrow':'lend'
    const available=[]
    for(const {row:loan,left} of loans.values()){
      if(loan.kind!==target||(!left&&row?.loan_id!==loan.id))continue
      const remaining=left+(row?.loan_id===loan.id?row.amount:0)
      const name=[loan.person,rp(loan.amount),dateLabel(loan.day),loan.memo!==loanNames[loan.kind]&&loan.memo].filter(Boolean).join(' · ')
      available.push({id:loan.id,name,remaining,loan})
    }
    const matches=available.filter(a=>a.loan.person.toLowerCase()===prefill.person?.toLowerCase())
    const selected=row?.loan_id||prefill.loan_id||(matches.length===1?matches[0].id:'')
    options(reference,available,'Pilih pinjaman',selected)
    reference.onchange=()=>{
      const item=available.find(a=>a.id===reference.value)
      day.min=item?.loan.day??'1900-01-01'
      amount.max=item?.remaining??maximum
      $('remaining').textContent=item?'Batas pembayaran '+rp(item.remaining):
        !available.length?'Tidak ada pinjaman yang bisa dibayar.':
        matches.length>1?'Ada beberapa pinjaman atas nama ini. Pilih salah satu.':
        prefill.person?'Nama belum cocok. Periksa pinjaman yang dipilih.':''
    }
    reference.onchange()
  }
  selector.onchange=update
  update()
}

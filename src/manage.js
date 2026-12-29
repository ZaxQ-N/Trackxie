import {change,restore} from './changes.js'
import {today} from './ledger.js'
import {brands,icons,maximum,nextMonth,shift,walletTypes} from './finance.js'
import {$,esc,rp,badge,symbol} from './ui.js'

const titles={wallets:'Dompet',categories:'Kategori'}
const iconNames=['Tunai','Bank','Dompet','Buku','Makan','Bus','Belanja','Ponsel']
const text=(name,label,value='')=>'<label>'+label+'<input name="'+name+'" required maxlength="40" pattern=".*\\S.*" value="'+esc(value)+'"></label>'
const money=(name,label,value='',min=0)=>'<label>'+label+' (Rp)<input name="'+name+'" type="number" inputmode="numeric" min="'+min+'" max="'+maximum+'" value="'+esc(value)+'" required></label>'
const select=(name,label,values,selected,labels=values)=>'<label>'+label+'<select name="'+name+'">'+values.map((v,i)=>'<option value="'+v+'" '+(v===selected?'selected':'')+'>'+labels[i]+'</option>').join('')+'</select></label>'
const action=(label,id)=>'<button type="button" data-action="'+id+'">'+label+'</button>'

export function lists(data,sums,masked,open){
  $('lists').replaceChildren()
  for(const [table,title] of Object.entries(titles)){
    const section=document.createElement('div')
    section.id=table
    section.innerHTML='<div class="split"><h2>'+title+'</h2><button class="text" aria-label="Tambah '+title.toLowerCase()+'">'+symbol('add')+'Tambah</button></div>'
    section.querySelector('button').onclick=()=>open(table)
    for(const row of data[table]){
      const button=document.createElement('button')
      button.className='row'
      let info=row.kind==='income'?'Pemasukan':row.kind==='expense'?'Pengeluaran':row.kind
      let value=''
      if(table==='wallets'){
        value=masked?'••••':rp(sums.wallets.get(row.id))
        if(row.main)info+=' · Utama'
      }
      if(row.archived)info+=' · Arsip'
      button.innerHTML=badge(row)+'<div>'+esc(row.name)+'<small>'+info+'</small></div>'+(value?'<b>'+value+'</b>':symbol('next'))
      button.onclick=()=>open(table,row)
      section.append(button)
    }
    if(!data[table].length)section.insertAdjacentHTML('beforeend','<p>Belum ada '+title.toLowerCase()+'.</p>')
    $('lists').append(section)
  }
}

export function manage(table,row,{data,owner,active,write,edit}){
  const form=$('manage'),modal=$('manager'),fields=form.elements
  const id=row?.id??crypto.randomUUID()
  const wallet=table==='wallets'
  const initial=data.entries.find(e=>e.kind==='opening'&&e.wallet===id)
  const used=data.entries.some(e=>e.wallet===id||e.destination===id||e.category===id)
  let title=titles[table],html='',submitLabel='Simpan'
  if(table==='restore'){
    title='Pulihkan cadangan'
    html='<p>Data akun ini akan diganti. Unduh cadangan terbaru dahulu.</p><label>Cadangan JSON<input type="file" name="backup" accept=".json" required></label>'
    submitLabel='Periksa cadangan'
  }else if(table==='budgets'){
    title='Anggaran harian'
    html=select('period','Periode',['week','month','custom'],row?.period,['Mingguan','Bulanan','Pilih tanggal'])+
      '<label>Uang saku berikutnya<input type="date" name="payday" required min="'+shift(today(),1)+'" value="'+(row?.payday>today()?row.payday:row?.period==='month'?nextMonth(today()):shift(today(),7))+'"></label>'+
      money('reserve','Dana cadangan',row?.reserve??0)+
      '<label class="check"><input type="checkbox" name="include" '+(row?.include_income?'checked':'')+'>Bagikan juga pemasukan hari ini</label><p>Anggaran dihitung sampai sehari sebelum uang saku berikutnya.</p>'
    if(row)html+=action('Nonaktifkan','remove')
  }else{
    html=text('name','Nama',row?.name)
    if(wallet){
      html='<div class="presets">'+Object.entries(brands).map(([icon,brand])=>
        '<button type="button" data-brand="'+icon+'">'+badge({icon})+brand.name+'</button>').join('')+'</div>'+html
    }
    html+=wallet?select('kind','Tipe',walletTypes,row?.kind):select('kind','Jenis',['expense','income'],row?.kind,['Pengeluaran','Pemasukan'])
    const choices=wallet?icons.concat(Object.keys(brands)):icons
    const labels=wallet?iconNames.concat(Object.values(brands).map(b=>b.name)):iconNames
    html+='<div class="appearance"><div id="preview"></div>'+select('icon','Ikon',choices,row?.icon,labels)+'<label>Warna<input type="color" name="color" value="'+(row?.color||'#216756')+'"></label></div>'
    if(wallet){
      if(!row)html+=money('opening','Saldo awal',0)
      else if(!row.archived)html+=action(initial?'Ubah saldo awal':'Atur saldo awal','opening')
      if(!row?.archived)html+='<label class="check"><input name="main" type="checkbox" '+(row?.main?'checked disabled':'')+'>Dompet utama</label>'
    }
    if(row&&!row.main){
      html+=action(row.archived?'Aktifkan lagi':'Arsipkan','archive')
      if(!used)html+=action('Hapus','remove')
    }
  }
  $('manageTitle').textContent=title
  $('inputs').innerHTML=html
  $('manageError').textContent=''
  $('confirm').textContent=submitLabel
  if(fields.icon){
    const presets=form.querySelectorAll('[data-brand]')
    const preview=()=>{
      $('preview').innerHTML=badge({icon:fields.icon.value,color:fields.color.value})
      for(const button of presets)button.setAttribute('aria-pressed',String(button.dataset.brand===fields.icon.value))
    }
    for(const button of presets)button.onclick=()=>{
      const key=button.dataset.brand,brand=brands[key],name=fields.namedItem('name')
      if(!name.value.trim()||name.value===brands[fields.icon.value]?.name)name.value=brand.name
      fields.icon.value=key
      fields.kind.value=brand.kind
      fields.color.value=brand.color
      preview()
    }
    fields.icon.onchange=fields.color.oninput=preview
    preview()
    if(!wallet&&used)fields.kind.disabled=true
  }
  if(fields.period)fields.period.onchange=()=>{
    if(fields.period.value!=='custom')fields.payday.value=fields.period.value==='week'?shift(today(),7):nextMonth(today())
  }
  $('back').onclick=()=>modal.close()
  let busy=false
  modal.oncancel=e=>{if(busy)e.preventDefault()}
  async function run(action){
    if(busy||!navigator.onLine)return
    busy=$('back').disabled=$('confirm').disabled=true
    try{
      let changes
      if(action==='opening'){modal.close();edit('opening',initial,{wallet:id});return}
      if(action==='archive'){
        if(!row.archived&&!confirm('Arsipkan? Riwayat tetap tersimpan.'))return
        changes=[change(table,{...row,archived:!row.archived},row)]
      }else if(action==='remove'){
        if(!confirm('Hapus '+title.toLowerCase()+' ini?'))return
        changes=[change(table,null,row)]
      }else if(table==='restore'){
        const file=fields.backup.files[0]
        if(!file||file.size>20*1024*1024)throw Error('Pilih cadangan JSON maksimal 20 MB.')
        try{changes=restore(data,JSON.parse(await file.text()),owner)}
        catch{throw Error('File tidak valid atau berasal dari akun lain.')}
        if(!active())return
        if(!changes.length)throw Error('Data sudah sama.')
        const removed=changes.filter(c=>!c.next).length
        if(!confirm('Pulihkan '+changes.length+' perubahan, termasuk '+removed+' penghapusan? Pastikan cadangan terbaru sudah disimpan.'))return
      }else if(table==='budgets'){
        changes=[change(table,{id,period:fields.period.value,payday:fields.payday.value,reserve:fields.reserve.valueAsNumber,include_income:fields.include.checked},row)]
      }else{
        const item={id,name:fields.namedItem('name').value.trim()}
        Object.assign(item,{kind:fields.kind.value,color:fields.color.value,icon:fields.icon.value,archived:row?.archived??false})
        if(wallet)item.main=!!fields.main?.checked
        changes=[change(table,item,row)]
        if(item.main&&!row?.main){
          const main=data.wallets.find(w=>w.main)
          changes.push(change(table,{...main,main:false},main))
        }
        if(wallet&&!row&&fields.opening.valueAsNumber)changes.push(change('entries',{
          id:crypto.randomUUID(),wallet:id,kind:'opening',amount:fields.opening.valueAsNumber,day:today(),
          memo:'Saldo awal',stamp:Date.now(),destination:null,category:null,fee:0
        }))
      }
      const saved=await write(changes)
      if(saved&&active())modal.close()
    }catch(e){if(active())$('manageError').textContent=e.message}
    finally{if(active()){busy=$('back').disabled=false;$('confirm').disabled=!navigator.onLine}}
  }
  $('inputs').onclick=e=>{if(e.target.dataset.action)run(e.target.dataset.action)}
  form.onsubmit=e=>{e.preventDefault();run()}
  modal.showModal()
}

import { createClient } from '@supabase/supabase-js'
import {localData, ordered, tables, validate} from './finance.js'
import {apply,same} from './changes.js'

const url=import.meta.env.VITE_SUPABASE_URL
export const db=url ? createClient(url,import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,{
  auth:{flowType:'pkce'}
}) : null

let database
function cache(owner,mode,value){
  database??=new Promise((resolve,reject)=>{
    const open=indexedDB.open('trackxie-v2',1)
    open.onupgradeneeded=()=>open.result.createObjectStore('books')
    open.onsuccess=()=>resolve(open.result)
    open.onerror=()=>{database=null;reject(open.error)}
  })
  return database.then(connection=>new Promise((resolve,reject)=>{
    const tx=connection.transaction('books',mode==='get'?'readonly':'readwrite')
    const store=tx.objectStore('books')
    const key=(url||'device')+':'+owner
    const request=mode==='put'?store.put(value,key):store[mode](key)
    tx.oncomplete=()=>resolve(request.result)
    tx.onabort=()=>reject(tx.error)
  }))
}
async function lock(owner,fn){
  const signal=AbortSignal.timeout(8000)
  try{return await navigator.locks.request('trackxie:'+owner,{signal},fn)}
  catch(error){
    if(error===signal.reason)throw Object.assign(Error('Akses catatan tertahan. Tutup tab Trackxie lain lalu coba lagi.'),{busy:true})
    throw error
  }
}
const broadcast=typeof BroadcastChannel==='function'?new BroadcastChannel('trackxie-v2'):null
export function onLocalChange(fn){
  if(broadcast)broadcast.onmessage=event=>fn(event.data)
}
async function save(owner,state){
  if(db&&!state.queue?.length)state.checked=Date.now()
  await cache(owner,'put',state)
  broadcast?.postMessage(owner)
}

async function rpc(owner,name,params){
  // The SDK may still be waiting for a session when the fetch deadline expires.
  const signal=AbortSignal.timeout(15000)
  const request=db.rpc('trackxie_'+name,{owner_id:owner,...params}).abortSignal(signal)
  const timeout=new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(Error('Koneksi ke server terlalu lama.')),{once:true}))
  const {error,data,status}=await Promise.race([request,timeout])
  if(error){
    const failure=Error('Server belum mengonfirmasi. Periksa koneksi lalu coba lagi.')
    failure.rejected=status===400||status===409||status===422
    throw failure
  }
  return data
}
async function pull(owner,known=-1){
  const result=await rpc(owner,'read',{known})
  if(result)validate(result.data)
  return result
}

const damaged=message=>Object.assign(Error(message),{damaged:true})
function deviceBook(){
  const raw=localStorage.getItem('trackxie.entries.v1')
  try{
    const data=validate(localData(raw===null?[]:JSON.parse(raw)))
    return {version:0,data}
  }catch{
    throw damaged('Format catatan lama rusak. Data asli tetap tersimpan di perangkat ini.')
  }
}

async function readBook(owner,allowReload=false){
  const record=await cache(owner,'get')
  if(record===undefined)return
  const queue=record?.queue??[]
  try{
    if(!Number.isSafeInteger(record.version)||record.version<0||!Array.isArray(queue))throw Error()
    validate(record.data)
    return record
  }catch{
    // Only reload under the owner lock, without discarding pending work.
    if(allowReload&&db&&navigator.onLine&&record?.pending==null&&Array.isArray(queue)&&!queue.length)return
    throw damaged('Salinan catatan rusak. Jangan hapus data situs.')
  }
}

export async function openBook(owner){
  return lock(owner,async()=>{
    const record=await readBook(owner,true)
    if(record)return record
    const initial=db?await pull(owner):deviceBook()
    initial.data.entries.sort(ordered)
    await save(owner,initial)
    return initial
  })
}

const requireOnline=()=>{
  if(!navigator.onLine)throw Error('Offline. Sambungkan internet untuk menyimpan.')
}
const stale='Data berubah. Tutup formulir dan periksa lagi sebelum memulihkan.'
const uncertain='Penyimpanan belum dikonfirmasi. Sambungkan kembali sebelum mencatat lagi.'

// Persist only a submitted online request. A restart must reuse both IDs and the original version.
async function send(owner,state,params,changes,restore){
  if(!state.pending)await cache(owner,'put',{...state,pending:{id:params.operation_id,changes,restore}})
  try{
    return await rpc(owner,'apply',params)
  }catch{
    try{
      requireOnline()
      return await rpc(owner,'apply',params)
    }catch(error){
      if(error.rejected){
        const {pending,...confirmed}=state
        await cache(owner,'put',confirmed)
        throw error
      }
      throw Object.assign(Error(uncertain),{pending:true})
    }
  }
}

async function publish(owner,state,changes,operationId,original,legacy=false){
  for(let attempt=0;attempt<3;attempt++){
    requireOnline()
    if(original&&state.version!==original.version)throw Error(stale)
    const conflicts=changes.flatMap(c=>{
      const current=state.data[c.table].find(row=>row.id===c.id)??null
      return same(current,c.before)||same(current,c.next)?[]:[{...c,current}]
    })
    if(conflicts.length){
      const error=Error('Catatan berubah di perangkat lain.')
      error.conflicts=conflicts
      error.state=state
      throw error
    }
    const pending=changes.filter(c=>!same(state.data[c.table].find(row=>row.id===c.id)??null,c.next))
    if(!pending.length)return state
    let data
    try{data=apply(state.data,pending)}
    catch(error){
      // A concurrent change may have removed a referenced wallet or paid off a loan.
      if(attempt>0)error.state=state
      throw error
    }
    if(db){
      const params={operation_id:operationId,expected:state.version,
        changes:pending.map(({table,id,next})=>({table,id,next}))}
      // The legacy queue already persists its own operation ID.
      const reply=legacy?await rpc(owner,'apply',params):await send(owner,state,params,pending,!!original)
      if(reply==='duplicate')return pull(owner)
      if(reply==='conflict'){
        state=await pull(owner)
        if(!original)continue
        throw Object.assign(Error(stale),{state})
      }
      if(reply!=='ok')throw Error('Penyimpanan ditolak.')
    }
    return {version:state.version+1,data}
  }
  throw Object.assign(Error('Data masih berubah. Coba lagi.'),{state})
}

export function commit(owner,changes,original){
  return lock(owner,async()=>{
    requireOnline()
    const state=await readBook(owner)
    if(!state)throw Error('Buka ulang akun.')
    if(state.pending)throw Object.assign(Error(uncertain),{pending:true})
    if(state.queue?.length)throw Error('Tinjau perubahan versi lama dahulu.')
    try{
      const saved=await publish(owner,state,changes,crypto.randomUUID(),original)
      await save(owner,saved)
      return saved
    }catch(error){
      if(error.state)await save(owner,error.state)
      else if(db&&!error.pending&&(await readBook(owner))?.pending)error.pending=true
      throw error
    }
  })
}

export function clearBook(owner,logout=false){
  return lock(owner,async()=>{
    const state=await cache(owner,'get')
    if(state?.queue!=null&&(!Array.isArray(state.queue)||state.queue.length))throw Error('Masih ada catatan versi lama.')
    if(state?.pending!=null)throw Error(uncertain)
    if(logout){
      const {data}=await db.auth.getSession()
      if(data.session?.user.id!==owner)throw Error('Akun berubah.')
    }
    // Local sign-out removes the session even if remote revocation fails.
    await cache(owner,'delete')
    if(logout){
      const {error}=await db.auth.signOut({scope:'local'})
      if(error)throw error
    }
  })
}

export async function sync(owner){
  const snapshot=await readBook(owner)
  if(!snapshot||!db||!navigator.onLine||snapshot.queue?.length)return snapshot
  // A suspended Android tab must not keep the write lock during an ordinary server read.
  const remote=snapshot.pending?null:await pull(owner,snapshot.version)
  return lock(owner,async()=>{
    const state=await readBook(owner)
    if(!state||state.queue?.length||state.version!==snapshot.version)return state
    if(state.pending){
      if(!navigator.onLine)return state
      const op=state.pending
      let fresh
      try{
        fresh=await publish(owner,state,op.changes,op.id,op.restore?state:null)
      }catch(error){
        if(error.rejected)return {...await readBook(owner),interrupted:true}
        if(!error.state)throw error
        if(!error.conflicts){
          await save(owner,error.state)
          return {...error.state,interrupted:true}
        }
        // Reuse the review dialog for a submitted request that now needs a human decision.
        fresh={...error.state,queue:[{...op,interrupted:true}]}
      }
      await save(owner,fresh)
      return fresh
    }
    if(snapshot.pending)return state
    if(remote)await save(owner,remote)
    return remote||{...state,checked:Date.now()}
  })
}

// Review a legacy edit or a conflicting online request. Offline edits stay disabled.
export function recover(owner,opId,choice){
  return lock(owner,async()=>{
    requireOnline()
    const legacy=await readBook(owner)
    const op=legacy?.queue?.[0]
    if(op?.id!==opId)throw Error('Catatan lama sudah berubah. Muat ulang.')
    const changes=choice.filter(c=>tables.includes(c.table))
    let state=await pull(owner)
    if(changes.length){
      if(op.restore&&legacy.version!==state.version)throw Error(stale)
      state=await publish(owner,state,changes,op.id,op.restore?state:null,true)
    }
    const queue=legacy.queue.slice(1)
    const result=queue.length?{...legacy,queue}:state
    await save(owner,result)
    return result
  })
}

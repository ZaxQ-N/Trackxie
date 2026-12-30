import {preview,build} from 'vite'
import {readFileSync} from 'node:fs'

export default async function(){
  process.env.VITE_SUPABASE_URL='https://trackxie-test.supabase.co'
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY='sb_publishable_test'
  process.env.VITE_GOOGLE_LOGIN='true'
  const outDir='.superpowers/test-sync'
  await build({mode:'online',logLevel:'error',build:{outDir}})
  const headers=Object.fromEntries([...readFileSync('public/_headers','utf8').matchAll(/^  (Content-Security-Policy|Permissions-Policy): (.+)/gm)].map(([,key,value])=>[key,value]))
  const serve=(outDir,port)=>preview({mode:'device',build:{outDir},preview:{headers,port,host:'127.0.0.1',strictPort:true}})
  const local=await serve('.superpowers/test-v2',4287)
  const cloud=await serve(outDir,4288)
  return async()=>Promise.all([local.close(),cloud.close()])
}

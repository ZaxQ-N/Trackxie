import {preview} from 'vite'
import {readFileSync} from 'node:fs'

export async function serve(dir,port){
  const csp=readFileSync('public/_headers','utf8').match(/Content-Security-Policy: (.+)/)[1]
  const server=await preview({configFile:false,mode:'device',envDir:false,build:{outDir:'.superpowers/'+dir},
    preview:{host:'127.0.0.1',port,strictPort:true,headers:{'Content-Security-Policy':csp}}})
  return ()=>server.close()
}
export const base='http://127.0.0.1:4367/'
export const signin='http://127.0.0.1:4368/'

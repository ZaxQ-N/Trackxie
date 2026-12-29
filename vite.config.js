import { copyFileSync, mkdirSync, readFileSync } from 'node:fs'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({mode}) => {
  const env = mode==='device' ? {} : loadEnv(mode, process.cwd())
  const url = env.VITE_SUPABASE_URL
  const key = env.VITE_SUPABASE_PUBLISHABLE_KEY
  if ((url || key) && (!/^https:\/\/[\w-]+\.supabase\.co\/?$/.test(url) || !key?.startsWith('sb_publishable_'))) {
    throw new Error('Cek Project URL dan publishable key Supabase di .env.local.')
  }
  if (!url && mode==='online') throw new Error('Isi .env.local sebelum deploy online.')
  if (!url) console.warn('Mode lokal: data hanya disimpan di browser.')
  mkdirSync('public/ocr', { recursive:true })
  for (const file of [
    'tesseract.js/dist/worker.min.js',
    'tesseract.js-core/tesseract-core-lstm.wasm.js',
    '@tesseract.js-data/ind/4.0.0_best_int/ind.traineddata.gz'
  ]) copyFileSync('node_modules/'+file, 'public/ocr/'+file.split('/').pop())
  return {define:mode==='device'?{'import.meta.env.VITE_SUPABASE_URL':'""','import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY':'""'}:{},plugins:[{
    name:'trackxie-shell',
    enforce:'post',
    generateBundle(_,bundle){
      const assets=Object.keys(bundle).filter(path=>path.startsWith('assets/')).map(path=>'/'+path)
      const shell=['/','/manifest.webmanifest','/favicon.ico','/trackxie-32.png','/trackxie-192.png','/trackxie-512.png',...assets]
      this.emitFile({type:'asset',fileName:'sw.js',source:
        'const shell='+JSON.stringify(shell)+', cacheName="trackxie-'+Date.now()+'"\n'+readFileSync('src/sw.js','utf8')})
    }
  }]}
})

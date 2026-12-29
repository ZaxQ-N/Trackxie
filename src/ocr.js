import {createWorker} from 'tesseract.js'
import {receiptDetails,receiptWallet} from './receipts.js'

export async function scan(file, signal, wallets){
  let worker,timer
  const aborted=new Promise((_,reject)=>{
    signal.addEventListener('abort',()=>reject(Error('cancelled')),{once:true})
    timer=setTimeout(()=>reject(Error('timeout')),60000)
  })
  const work=async()=>{
    const image=await createImageBitmap(file,{imageOrientation:'from-image'})
    const canvas=document.createElement('canvas')
    try{
      const {width,height}=image
      if(width*height>16000000||Math.max(width,height)>16000||signal.aborted)throw Error('size')
      const scale=Math.min(2,Math.max(1,1000/width),Math.sqrt(4000000/(width*height)),8192/Math.max(width,height))
      canvas.width=Math.max(1,Math.round(width*scale))
      canvas.height=Math.max(1,Math.round(height*scale))
      const ctx=canvas.getContext('2d')
      ctx.fillStyle='white'
      ctx.fillRect(0,0,canvas.width,canvas.height)
      ctx.filter='grayscale(1) contrast(1.15)'
      ctx.drawImage(image,0,0,canvas.width,canvas.height)
    }finally{image.close()}
    const path=location.origin+'/ocr'
    worker=await createWorker('ind',1,{
      workerBlobURL:false, workerPath:path+'/worker.min.js',
      corePath:path+'/tesseract-core-lstm.wasm.js', langPath:path,
      errorHandler:()=>{}
    })
    if(signal.aborted || !timer) return worker.terminate()
    const {data}=await worker.recognize(canvas)
    const result=receiptDetails(data.text)
    result.wallet=receiptWallet(wallets,result.provider)
    return result
  }
  try { return await Promise.race([work(),aborted]) }
  finally {clearTimeout(timer);timer=null;worker?.terminate()}
}

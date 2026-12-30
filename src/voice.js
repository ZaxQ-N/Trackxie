const digits=['nol','satu','dua','tiga','empat','lima','enam','tujuh','delapan','sembilan']
const word='(?:\\d+|'+digits.join('|')+'|sepuluh|sebelas|belas|puluh|seratus|ratus|seribu|ribu|juta)\\b'
const numberPhrase=new RegExp('\\b'+word+'(?: '+word+')*','gi')
const invalid='Nominal belum jelas. Coba ucapkan “kopi lima belas ribu”.'

// Speech engines can mix digits and words, e.g. "12 ribu lima ratus".
export function spokenPhrase(text){
  const phrase=text.trim().replace(/[.!?]+$/,'').replace(/\s+/g,' ')
  if(!phrase||phrase.length>140||/\b(minus|negatif|koma|setengah|miliar|milyar|triliun)\b/i.test(phrase))throw Error(invalid)
  return phrase.replace(numberPhrase,raw=>{
    if(/^\d+(?: (?:ribu|juta))?$/i.test(raw))return raw
    const words=raw.toLowerCase().replace(/\bse(ratus|ribu)\b/g,'satu $1').split(' ')
    const unit=()=>digits.indexOf(words[0])>0?digits.indexOf(words.shift()):0
    function group(){
      if(/^\d+$/.test(words[0]))return Number(words.shift())
      let n=0
      if(words[1]==='ratus'&&digits.includes(words[0])){n=unit()*100;words.shift()}
      if(words[0]==='sepuluh'||words[0]==='sebelas')return n+(words.shift()==='sepuluh'?10:11)
      const digit=unit()
      if(digit&&words[0]==='belas'){words.shift();return n+10+digit}
      if(digit&&words[0]==='puluh'){words.shift();return n+digit*10+unit()}
      return n+digit
    }
    let total=0
    for(const [scale,factor] of [['juta',1000000],['ribu',1000],[undefined,1]]){
      if(scale&&!words.includes(scale))continue
      if(!words.length)break
      const value=group()
      if(!value||value>999||words[0]!==scale)throw Error(invalid)
      words.shift()
      total+=value*factor
    }
    return String(total)
  }).replace(/\brupiah\b/gi,'').replace(/\s+/g,' ').trim()
}

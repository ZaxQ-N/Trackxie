import {test,expect} from '@playwright/test'

test('suara perlu izin, hasil dapat diedit, rekaman lama tidak bisa mengisi ulang',async({page:p})=>{
  await p.addInitScript(()=>{
    window.SpeechRecognition=class {
      start(){window.mic=this}
      abort(){this.cancelled=true}
      result(text){this.onresult({results:[{isFinal:true,0:{transcript:text}}]})}
    }
  })
  const response=await p.goto('/')
  expect(response.headers()['permissions-policy']).toBe('camera=(), microphone=(self), geolocation=()')
  await p.click('#add')
  await p.click('#voice') // Playwright dismisses the first prompt.
  expect(await p.evaluate(()=>!!window.mic)).toBe(false)
  p.on('dialog',d=>d.accept())
  await p.click('#voice')
  expect(await p.evaluate(()=>mic.lang)).toBe('id-ID')
  await p.evaluate(()=>mic.onerror({error:'not-allowed'}))
  await expect(p.locator('#voiceStatus')).toContainText('tidak diizinkan')
  await p.click('#voice')
  await p.click('#closeActions')
  await expect.poll(()=>p.evaluate(()=>mic.cancelled)).toBe(true)
  await p.click('#add')
  await p.evaluate(()=>mic.result('Kopi 15 ribu'))
  await expect(p.locator('#phrase')).toHaveValue('')
  await p.click('#voice')
  await p.evaluate(()=>mic.result('Kopi sepuluh atau lima belas ribu'))
  await expect(p.locator('#parseError')).toContainText('nominal')
  await p.click('#voice')
  await p.evaluate(()=>mic.result('Seblak lima belas ribu tunai.'))
  await expect(p.locator('#entry [name=amount]')).toHaveValue('15000')
  await expect(p.locator('#entry [name=category] option:checked')).toHaveText('Makanan')
  await expect(p.locator('#total')).toHaveText('Rp0')
  await p.fill('#entry [name=amount]','17000')
  await p.click('#save')
  await expect(p.locator('#spent')).toHaveText('Rp17.000')
  await expect(p.locator('#rows .row')).toHaveCount(1)
})

test('kamera hanya pada aplikasi seluler dan impor galeri tetap terpisah',async({page:p})=>{
  await p.goto('/')
  await p.click('#add')
  await expect(p.locator('#camera')).toBeHidden()
  await p.addInitScript(()=>{
    Object.defineProperty(navigator,'userAgent',{value:'Android'})
    const match=window.matchMedia.bind(window)
    window.matchMedia=q=>q==='(display-mode: standalone)'?{matches:true}:match(q)
  })
  await p.reload()
  await p.click('#add')
  const chooser=p.waitForEvent('filechooser')
  await p.click('#camera')
  await expect(p.locator('#file')).toHaveAttribute('capture','environment')
  await expect(p.locator('#file')).toHaveAttribute('accept','image/*')
  await (await chooser).setFiles('e2e/receipt.png')
  await expect(p.locator('#entry [name=amount]')).toHaveValue('12500',{timeout:20000})
  await expect(p.locator('#total')).toHaveText('Rp0')
  await p.click('#cancel')
  await p.click('#add')
  await p.click('#receipt')
  await expect(p.locator('#file')).not.toHaveAttribute('capture')
  await expect(p.locator('#file')).toHaveAttribute('accept','image/jpeg,image/png,image/webp')
})

test('iOS hanya menampilkan tombol foto dalam mode standalone',async({page:p})=>{
  await p.addInitScript(()=>{
    Object.defineProperty(navigator,'userAgent',{value:'iPhone'})
    Object.defineProperty(navigator,'standalone',{value:!!location.search})
    window.webkitSpeechRecognition=window.SpeechRecognition=undefined
  })
  for(const path of ['/','/?installed']){
    await p.goto(path)
    await p.click('#add')
    await expect(p.locator('#voice')).toBeHidden()
    await expect(p.locator('#camera')).toBeVisible({visible:path!=='/'})
  }
})

test.use({hasTouch:true})
test('grafik harian, kategori, perbandingan dan privasi saat animasi',async({page:p})=>{
  await p.clock.setFixedTime(new Date('2026-03-12T05:00:00Z'))
  await p.setViewportSize({width:360,height:800})
  await p.goto('/')
  for(const text of ['Kopi 20k 2026-02-01','Gaji 100k 2026-02-12','Kopi 15k','Bensin 5k 2026-03-01','Gaji 125k']){
    await p.click('#add')
    await p.fill('#phrase',text)
    await p.press('#phrase','Enter')
    await p.click('#save')
  }
  await expect(p.locator('#trends li')).toHaveText(['Makanan 75%','Transportasi 25%'])
  await expect(p.locator('.spark>span')).toHaveText(['0%','+25%'])
  const slider=p.getByRole('slider',{name:'Pengeluaran harian'})
  await slider.tap()
  await expect(slider).toBeFocused()
  await expect(p.locator('.spark small').first()).toBeVisible()
  await expect(slider).not.toHaveValue('11')
  await slider.press('Home')
  await expect(p.locator('.spark small').first()).toBeVisible()
  await expect(slider).toHaveAttribute('aria-valuetext',/1 Mar 2026 · Rp5.000/)
  await slider.press('End')
  await expect(slider).toHaveAttribute('aria-valuetext',/12 Mar 2026 · Rp15.000/)
  await expect(p.locator('#net')).toHaveText('Rp105.000')
  await p.emulateMedia({reducedMotion:'no-preference'})
  await p.reload()
  await p.waitForFunction(()=>/^Rp[1-9]/.test(document.querySelector('#spent').textContent)&&document.querySelector('#spent').textContent!=='Rp20.000')
  await p.click('#privacy')
  await p.waitForTimeout(500)
  await expect(p.locator('#trends')).toBeEmpty()
  await expect(p.locator('#net')).toHaveText('••••')
  await expect(p.locator('#dashboard')).not.toContainText('Rp')
})

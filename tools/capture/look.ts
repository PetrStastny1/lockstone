// Dev helper: screenshots of the main screens at phone and desktop sizes. Usage: node tools/capture/look.ts <url> <outDir> [levelId]
import { chromium } from '@playwright/test'
const [url, out, levelId = 'j3'] = process.argv.slice(2)
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' })
const errors: string[] = []
for (const [name, vp] of [['phone', { width: 390, height: 844 }], ['desktop', { width: 1440, height: 900 }]] as const) {
  const page = await browser.newPage({ viewport: vp, deviceScaleFactor: name === 'phone' ? 2 : 1 })
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  page.on('pageerror', (e) => errors.push(String(e)))
  // Unlock everything up to the requested level so any screen can be seen.
  await page.addInitScript((id) => {
    const stars: Record<string, number> = {}
    const n = Number(id.slice(1))
    for (let i = 1; i < n; i++) stars[`j${i}`] = 3
    if (id.startsWith("d")) { for (let i = 1; i <= 30; i++) stars[`j${i}`] = 3; for (let i = 1; i < n; i++) stars[`d${i}`] = 3; delete stars[`j${n}`] }
    localStorage.setItem('lockstone.save.v1', JSON.stringify({ version: 1, coins: 140, stars, best: {}, owned: ['ivory'], finish: 'ivory', daily: { last: null, streak: 0, best: 0 }, settings: { sound: false, vibration: false, lang: null } }))
  }, levelId)
  await page.goto(url)
  await page.waitForTimeout(1600)
  await page.screenshot({ path: `${out}/${name}-title.png` })
  await page.click('[data-action="levels"]')
  await page.waitForTimeout(300)
  if (levelId.startsWith('d')) { await page.click('[data-action="tab"][data-value="docks"]'); await page.waitForTimeout(200) }
  await page.screenshot({ path: `${out}/${name}-levels.png` })
  await page.click(`[data-action="open"][data-id="${levelId}"]`)
  await page.waitForTimeout(500)
  await page.screenshot({ path: `${out}/${name}-play.png` })
  await page.close()
}
await browser.close()
console.log(errors.length ? errors.join('\n') : 'no console errors')

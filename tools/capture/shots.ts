// Dev helper: one screenshot of a level (or the title) with a chosen theme and viewport, optionally after N moves of
// the stored solution. Usage: node tools/capture/shots.ts <url> <out.png> <levelId|title|collection> <w>x<h> [atelier|noir] [moves] [scale]
import { chromium } from '@playwright/test'
import levels from '../../src/content/levels.json' with { type: 'json' }

const [url, out, target, size, theme = 'atelier', movesArg = '0', scaleArg = '2'] = process.argv.slice(2)
const [width, height] = size.split('x').map(Number)
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome' })
const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: Number(scaleArg), hasTouch: width < 700, isMobile: width < 700 })
const errors: string[] = []
page.on('pageerror', (e) => errors.push(String(e)))
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
await page.addInitScript(([id, th]) => {
  const stars: Record<string, number> = {}
  for (let i = 1; i <= 150; i++) stars[`j${i}`] = 3
  for (let i = 1; i <= 45; i++) stars[`d${i}`] = 3
  localStorage.setItem('lockstone.save.v1', JSON.stringify({ version: th === 'v1' ? 1 : 2, coins: 140, stars: id === 'fresh' ? {} : stars, best: {}, owned: ['ivory'], finish: 'ivory', prompted: [], themes: ['atelier', 'noir'], theme: th, daily: { last: null, streak: 0, best: 0 }, settings: { sound: false, vibration: false, lang: 'en' } }))
}, [target, theme])
await page.goto(url)
await page.waitForTimeout(900)
if (target === 'collection') await page.click('[data-action="collection"]')
else if (target !== 'title' && target !== 'fresh') {
  await page.click('[data-action="levels"]')
  if (target.startsWith('d')) await page.click('[data-action="tab"][data-value="docks"]')
  await page.click(`[data-action="open"][data-id="${target}"]`)
  await page.waitForTimeout(400)
  const level = (levels as { id: string; solution: number[] }[]).find((l) => l.id === target)!
  for (const cell of level.solution.slice(0, Number(movesArg))) {
    await page.locator(`.tile[data-cell="${cell}"]`).click()
    await page.waitForTimeout(170)
  }
}
await page.waitForTimeout(500)
await page.screenshot({ path: out })
await browser.close()
if (errors.length) console.log(errors.join('\n'))

// Critic helper: plays the opening like a new player and saves key moments. Usage: node tools/capture/moments.ts <url> <outDir>
import { chromium, type Page } from '@playwright/test'
import levels from '../../src/content/levels.json' with { type: 'json' }

type L = { id: string; solution: number[] }
const all = levels as L[]
const [url, out] = process.argv.slice(2)
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' })
const errors: string[] = []

async function solve(page: Page, level: L, upTo = level.solution.length): Promise<void> {
  for (const cell of level.solution.slice(0, upTo)) {
    await page.locator(`.tile[data-cell="${cell}"]`).click()
    await page.waitForFunction(() => !document.querySelector('.tile.fast'))
    await page.waitForTimeout(140)
  }
}

for (const [name, vp] of [['desktop', { width: 1366, height: 768 }], ['phone', { width: 390, height: 844 }]] as const) {
  const page = await browser.newPage({ viewport: vp, deviceScaleFactor: name === 'phone' ? 2 : 1, isMobile: name === 'phone', hasTouch: name === 'phone' })
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  await page.goto(url)
  await page.waitForTimeout(1200)
  await page.screenshot({ path: `${out}/${name}-01-title.png` })
  await page.locator('[data-action="continue"]').click()
  await page.waitForTimeout(400)
  await page.screenshot({ path: `${out}/${name}-02-l1.png` })
  await page.locator(`.tile[data-cell="${all[0].solution[0]}"]`).click()
  await page.waitForTimeout(160)
  await page.screenshot({ path: `${out}/${name}-03-lock.png` })
  await page.waitForTimeout(1400)
  await page.screenshot({ path: `${out}/${name}-04-result.png` })
  await page.locator('[data-action="next"]').click()
  await solve(page, all[1])
  await page.waitForTimeout(1400)
  await page.locator('[data-action="next"]').click()
  await page.waitForTimeout(300)
  // Select a cargo tile that is not next to the gap: arrows appear.
  const cargo = page.locator('.tile.cargo').first()
  await cargo.click()
  await page.waitForTimeout(250)
  await page.screenshot({ path: `${out}/${name}-05-l3-select.png` })
  await solve(page, all[2], Math.floor(all[2].solution.length / 2))
  await page.locator('[data-action="hint"]').click()
  await page.waitForTimeout(600)
  await page.screenshot({ path: `${out}/${name}-06-l3-hint.png` })
  await page.close()
}
await browser.close()
console.log(errors.length ? errors.join('\n') : 'no console errors')

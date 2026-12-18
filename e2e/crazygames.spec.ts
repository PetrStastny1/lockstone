// The CrazyGames Full Launch build against a fake SDK (Codex review 2026-12-18): a hanging SDK, gameplay events around
// the pause sheet, one double-coins claim per result and the ad mute kept apart from the portal mute.
import { expect, test, type Page } from '@playwright/test'
import levels from '../src/content/levels.json' with { type: 'json' }

const port = Number(process.env.E2E_PORT ?? '43391') + 1
test.use({ baseURL: `http://127.0.0.1:${port}` })

const SDK_URL = 'https://sdk.crazygames.com/crazygames-sdk-v3.js'
const first = (levels as { solution: number[] }[])[0]

/** Records gameplay calls and holds each ad open until the test finishes it. */
const FAKE_SDK = `
window.__cg = { calls: [], ads: [], listeners: [] }
window.CrazyGames = { SDK: {
  environment: 'crazygames',
  init: async () => {},
  game: {
    gameplayStart: () => __cg.calls.push('start'),
    gameplayStop: () => __cg.calls.push('stop'),
    loadingStart: () => {},
    loadingStop: () => {},
    happytime: () => {},
    settings: { muteAudio: false },
    addSettingsChangeListener: (l) => __cg.listeners.push(l),
  },
  ad: { requestAd: (type, cb) => { __cg.calls.push('ad:' + type); __cg.ads.push(cb); cb.adStarted() } },
  user: { systemInfo: { locale: 'en-US', device: { type: 'desktop' } } },
} }
`

type Cg = { calls: string[]; ads: { adFinished: () => void }[]; listeners: ((s: { muteAudio: boolean }) => void)[] }
type Hook = { state: () => { silent: boolean }; progress: () => { coins: number } }

async function withFakeSdk(page: Page): Promise<void> {
  await page.route(SDK_URL, (route) => route.fulfill({ contentType: 'text/javascript', body: FAKE_SDK }))
  await page.goto('/')
  await page.evaluate(() => localStorage.setItem('lockstone.save.v1', JSON.stringify({ version: 3, settings: { sound: true, vibration: false, lang: 'en' } })))
  await page.reload()
  await expect(page.locator('[data-action="continue"]')).toBeVisible()
}

const gameplay = (page: Page) => page.evaluate(() => (window as unknown as { __cg: Cg }).__cg.calls.filter((c) => c === 'start' || c === 'stop'))
const silent = (page: Page) => page.evaluate(() => (window as unknown as { __lockstone: Hook }).__lockstone.state().silent)
const coinsOf = (page: Page) => page.evaluate(() => (window as unknown as { __lockstone: Hook }).__lockstone.progress().coins)

test('an SDK script that never loads still opens the game (local fallback after the time limit)', async ({ page }) => {
  // The request is never answered, so the page never fires "load".
  await page.route(SDK_URL, () => {})
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('[data-action="continue"]')).toBeVisible({ timeout: 10_000 })
  await page.locator('[data-action="continue"]').click()
  await expect(page.locator('[data-name]')).toHaveText('Level 1')
})

test('gameplay starts again whenever the pause sheet is dismissed: Resume, Escape, backdrop and Restart', async ({ page }) => {
  await withFakeSdk(page)
  // Level 2: level 1 is won by its first tap.
  await page.locator('[data-action="continue"]').click()
  await page.locator(`.tile[data-cell="${first.solution[0]}"]`).click()
  await page.locator('[data-layer] [data-action="next"]').click()
  await expect(page.locator('[data-name]')).toHaveText('Level 2')
  const second = (levels as { solution: number[] }[])[1]
  await page.locator(`.tile[data-cell="${second.solution[0]}"]`).click()
  await expect(page.locator('[data-moves]')).toHaveText('1')
  const before = (await gameplay(page)).length

  const layer = page.locator('[data-layer]')
  await page.locator('[data-action="pause"]').click()
  await layer.locator('.btn.primary[data-action="close"]').click()
  await page.keyboard.press('Escape')
  await expect(layer).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(layer).toHaveCount(0)
  await page.locator('[data-action="pause"]').click()
  await layer.click({ position: { x: 4, y: 4 } })
  await expect(layer).toHaveCount(0)
  await page.locator('[data-action="pause"]').click()
  await layer.locator('[data-action="restart"]').click()
  await expect(layer).toHaveCount(0)

  expect((await gameplay(page)).slice(before)).toEqual(['stop', 'start', 'stop', 'start', 'stop', 'start', 'stop', 'start'])
})

test('double coins pays once per result even when tapped twice while the ad runs; the portal unmuting mid-ad keeps the ad silent', async ({ page }) => {
  await withFakeSdk(page)
  await page.locator('[data-action="continue"]').click()
  await page.locator(`.tile[data-cell="${first.solution[0]}"]`).click()
  const double = page.locator('[data-layer] [data-action="double"]')
  await expect(double).toBeVisible()
  const coins = await coinsOf(page)
  const reward = Number((await double.textContent())!.match(/\+(\d+)/)![1])

  // Two taps in the same moment, before the ad has answered.
  await double.evaluate((b: HTMLElement) => {
    b.click()
    b.click()
  })
  expect(await page.evaluate(() => (window as unknown as { __cg: Cg }).__cg.ads.length)).toBe(1)
  expect(await silent(page)).toBe(true)
  await page.evaluate(() => (window as unknown as { __cg: Cg }).__cg.listeners.forEach((l) => l({ muteAudio: false })))
  expect(await silent(page)).toBe(true)

  await page.evaluate(() => (window as unknown as { __cg: Cg }).__cg.ads[0].adFinished())
  await expect(double).toHaveCount(0)
  expect(await coinsOf(page)).toBe(coins + reward)
  expect(await silent(page)).toBe(false)
})

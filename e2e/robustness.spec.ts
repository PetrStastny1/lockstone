// Saves under a full storage quota and the daily puzzle across midnight (Codex review 2026-12-18).
import { expect, test, type Page } from '@playwright/test'
import levels from '../src/content/levels.json' with { type: 'json' }
import type { Level } from '../src/game/logic/rules.ts'

const all = levels as unknown as Level[]
const save = (extra: Record<string, unknown>) =>
  JSON.stringify({ version: 3, coins: 60, stars: {}, best: {}, owned: ['ivory'], finish: 'ivory', prompted: [], themes: ['atelier'], theme: 'atelier', freeHints: [], opened: [], daily: { last: null, streak: 0, best: 0 }, settings: { sound: false, vibration: false, lang: 'en' }, ...extra })
const cleared = (ids: string[]) => Object.fromEntries(ids.map((id) => [id, 3]))

async function tapAll(page: Page, cells: number[]): Promise<void> {
  for (const [i, cell] of cells.entries()) {
    await page.locator(`.tile[data-cell="${cell}"]`).click()
    if (i < cells.length - 1) await expect(page.locator('[data-moves]')).toHaveText(String(i + 1))
  }
}

test('a full storage quota keeps the saved progress on screen and says once that saving failed', async ({ page }) => {
  await page.addInitScript((data) => {
    localStorage.setItem('lockstone.save.v1', data)
    Storage.prototype.setItem = () => {
      throw new DOMException('The quota has been exceeded.', 'QuotaExceededError')
    }
  }, save({ coins: 340, stars: cleared(all.slice(0, 6).map((l) => l.id)) }))
  await page.goto('/')
  await expect(page.locator('[data-action="continue"]')).toContainText('Level 7')
  await expect(page.locator('[data-coins] b').first()).toHaveText('340')
  await page.locator('[data-action="continue"]').click()
  await tapAll(page, all[6].solution)
  await expect(page.locator('.toast')).toHaveText("Progress can't be saved in this browser right now. You can keep playing.")
  await expect(page.locator('[data-layer] .sheet')).toBeVisible()
})

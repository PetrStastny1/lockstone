// Store media from the real game on the dev server: three covers and two silent 1080p videos that open on the cover.
// Usage: npx vite --port 5190 (another shell), then node tools/capture/media.ts http://127.0.0.1:5190 submission
import { chromium, type Page } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { mkdirSync, readdirSync, rmSync } from 'node:fs'
import levels from '../../src/content/levels.json' with { type: 'json' }

type L = { id: string; solution: number[] }
const all = levels as L[]
const byId = (id: string) => all.find((l) => l.id === id)!
const [base = 'http://127.0.0.1:5190', outDir = 'submission'] = process.argv.slice(2)
const covers = `${outDir}/covers`
const videos = `${outDir}/video`
mkdirSync(covers, { recursive: true })
mkdirSync(videos, { recursive: true })
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome' })

for (const [name, w, h] of [
  ['cover-1920x1080', 1920, 1080],
  ['cover-800x1200', 800, 1200],
  ['cover-800x800', 800, 800],
  ['frame-1080x1620', 1080, 1620],
] as const) {
  const page = await browser.newPage({ viewport: { width: w, height: h } })
  await page.goto(`${base}/tools/capture/cover.html?w=${w}&h=${h}`)
  await page.waitForSelector('body[data-ready]')
  await page.waitForTimeout(120)
  await page.screenshot({ path: `${covers}/${name}.png` })
  if (!name.startsWith('frame')) execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', `${covers}/${name}.png`, '-q:v', '2', `${covers}/${name}.jpg`])
  await page.close()
}

function save(stars: string[], extra: Record<string, unknown> = {}): string {
  return JSON.stringify({ version: 1, coins: 140, stars: Object.fromEntries(stars.map((id) => [id, 3])), best: {}, owned: ['ivory', 'slate'], finish: 'ivory', daily: { last: null, streak: 3, best: 3 }, settings: { sound: false, vibration: false, lang: 'en' }, ...extra })
}

async function solve(page: Page, level: L, gap: number, count = level.solution.length): Promise<void> {
  for (const cell of level.solution.slice(0, count)) {
    await page.locator(`.tile[data-cell="${cell}"]`).click()
    await page.waitForTimeout(gap)
  }
}

const journeyBefore = (n: number) => Array.from({ length: n - 1 }, (_, i) => `j${i + 1}`)
const docksBefore = (n: number) => [...journeyBefore(31), ...Array.from({ length: n - 1 }, (_, i) => `d${i + 1}`)]

const scripts: { name: string; viewport: { width: number; height: number }; touch: boolean; cover: string; save: string; run: (page: Page) => Promise<void> }[] = [
  {
    name: 'lockstone-landscape-1920x1080',
    viewport: { width: 1920, height: 1080 },
    touch: false,
    cover: `${covers}/cover-1920x1080.png`,
    save: save(journeyBefore(46)),
    run: async (page) => {
      await page.waitForTimeout(1500)
      await page.locator('[data-action="continue"]').click()
      await page.waitForTimeout(700)
      await solve(page, byId('j46'), 300)
      await page.waitForTimeout(2300)
      await page.locator('[data-action="next"]').click()
      await page.waitForTimeout(600)
      await solve(page, byId('j47'), 300, 12)
      await page.waitForTimeout(400)
    },
  },
  {
    name: 'lockstone-portrait-1080x1620',
    viewport: { width: 1080, height: 1620 },
    touch: true,
    cover: `${covers}/frame-1080x1620.png`,
    save: save(docksBefore(9)),
    run: async (page) => {
      await page.waitForTimeout(1300)
      await page.locator('[data-action="docks"]').click()
      await page.waitForTimeout(700)
      await solve(page, byId('d9'), 330)
      await page.waitForTimeout(2300)
      await page.locator('[data-action="next"]').click()
      await page.waitForTimeout(600)
      await solve(page, byId('d10'), 330, 9)
      await page.waitForTimeout(400)
    },
  },
]

for (const s of scripts) {
  const dir = `/tmp/lockstone-video-${s.name}`
  rmSync(dir, { recursive: true, force: true })
  const context = await browser.newContext({ viewport: s.viewport, hasTouch: s.touch, isMobile: false, recordVideo: { dir, size: s.viewport } })
  const page = await context.newPage()
  await page.addInitScript((data) => localStorage.setItem('lockstone.save.v1', data), s.save)
  const started = Date.now()
  await page.goto(base)
  await page.waitForSelector('[data-action="continue"]')
  const lead = (Date.now() - started) / 1000
  await s.run(page)
  await context.close()
  const webm = `${dir}/${readdirSync(dir).find((f) => f.endsWith('.webm'))}`
  const { width: w, height: h } = s.viewport
  // 1.5 s of the static cover, then gameplay from the first painted title frame; H.264, no audio, 30 fps, max 20 s.
  execFileSync('ffmpeg', [
    '-y', '-loglevel', 'error',
    '-loop', '1', '-t', '1.5', '-framerate', '30', '-i', s.cover,
    '-ss', lead.toFixed(2), '-i', webm,
    '-filter_complex', `[0:v]scale=${w}:${h},setsar=1,fps=30,format=yuv420p[a];[1:v]scale=${w}:${h},setsar=1,fps=30,format=yuv420p[b];[a][b]concat=n=2:v=1:a=0[v]`,
    '-map', '[v]', '-an', '-t', '19.5', '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-movflags', '+faststart',
    `${videos}/${s.name}.mp4`,
  ])
}
rmSync(`${covers}/frame-1080x1620.png`, { force: true })
await browser.close()

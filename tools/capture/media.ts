// Store media from the real game on the dev server: three covers and two silent 1080p videos that open on the cover.
// Usage: npx vite --port 5190 (another shell), then node tools/capture/media.ts http://127.0.0.1:5190 submission
import { chromium, type Page } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { mkdirSync, readdirSync, rmSync } from 'node:fs'
import levels from '../../src/content/levels.json' with { type: 'json' }

type L = { id: string; solution: number[] }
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
  return JSON.stringify({ version: 2, coins: 140, stars: Object.fromEntries(stars.map((id) => [id, 3])), best: {}, owned: ['ivory', 'slate'], finish: 'ivory', prompted: ['slate'], themes: ['atelier'], theme: 'atelier', daily: { last: null, streak: 3, best: 3 }, settings: { sound: false, vibration: false, lang: 'en' }, ...extra })
}

async function solve(page: Page, level: L, gap: number, count = level.solution.length): Promise<void> {
  for (const cell of level.solution.slice(0, count)) {
    await page.locator(`.tile[data-cell="${cell}"]`).click()
    await page.waitForTimeout(gap)
  }
}

type Full = L & { mode: string; opt: number; targets?: number[]; lanes?: number[][]; rows: string[]; w: number }
const full = levels as unknown as Full[]
const journeyIds = full.filter((l) => l.mode === 'journey').map((l) => l.id)
const docksIds = full.filter((l) => l.mode === 'docks').map((l) => l.id)
const before = (ids: string[], id: string) => ids.slice(0, ids.indexOf(id))

/** Moves until the first lock along the stored solution (the lock moment should come within ~3 s). */
async function firstLock(level: Full): Promise<number> {
  const { parseCells, play, lockedMask } = await import('../../src/game/logic/rules.ts')
  for (let k = 1; k <= level.solution.length; k++) {
    const cells = play(level as never, parseCells(level as never), level.solution.slice(0, k))!
    if (lockedMask(level as never, cells).some((v) => v)) return k
  }
  return level.solution.length
}
const pickJourney = async () => {
  for (const l of full.filter((x) => x.mode === 'journey' && x.opt <= 24 && (x.targets?.length ?? 0) >= 2).slice(15)) if ((await firstLock(l)) <= 9) return l
  throw new Error('no journey level for the video')
}
const pickDocks = async () => {
  for (const l of full.filter((x) => x.mode === 'docks' && (x.lanes?.length ?? 0) === 3)) if ((await firstLock(l)) <= 8) return l
  throw new Error('no docks level for the video')
}
const jl = await pickJourney()
const dl = await pickDocks()
const allCleared = [...journeyIds, ...docksIds]

async function openDock(page: Page, id: string): Promise<void> {
  await page.locator('[data-action="levels"]').first().click()
  await page.waitForTimeout(350)
  await page.locator('[data-action="tab"][data-value="docks"]').click()
  await page.waitForTimeout(250)
  await page.locator(`[data-action="open"][data-id="${id}"]`).click()
  await page.waitForTimeout(500)
}

const scripts: { name: string; viewport: { width: number; height: number }; touch: boolean; cover: string; save: string; run: (page: Page) => Promise<void> }[] = [
  {
    // A Journey tray locks its first cargo within ~3 s, then Docks fill their coloured lanes.
    name: 'lockstone-landscape-1920x1080',
    viewport: { width: 1920, height: 1080 },
    touch: false,
    cover: `${covers}/cover-1920x1080.png`,
    save: save([...before(journeyIds, jl.id), ...docksIds.filter((id) => id !== dl.id)]),
    run: async (page) => {
      await page.waitForTimeout(500)
      await page.locator('[data-action="continue"]').click()
      await page.waitForTimeout(400)
      await solve(page, jl, 210)
      await page.waitForTimeout(1900)
      await openDock(page, dl.id)
      await solve(page, dl, 230)
      await page.waitForTimeout(1500)
    },
  },
  {
    name: 'lockstone-portrait-1080x1620',
    viewport: { width: 1080, height: 1620 },
    touch: true,
    cover: `${covers}/frame-1080x1620.png`,
    save: save(allCleared.filter((id) => id !== dl.id && id !== jl.id)),
    run: async (page) => {
      await page.waitForTimeout(500)
      await openDock(page, dl.id)
      await solve(page, dl, 230)
      await page.waitForTimeout(1900)
      await page.locator('[data-layer] [data-action="levels"]').first().click()
      await page.waitForTimeout(300)
      await page.locator('[data-action="tab"][data-value="journey"]').click()
      await page.locator(`[data-action="open"][data-id="${jl.id}"]`).click()
      await page.waitForTimeout(400)
      await solve(page, jl, 210)
      await page.waitForTimeout(1500)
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

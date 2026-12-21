import '../styles/main.css'
import { LEVELS } from '../content/index.ts'
import { Haptics, Sound } from '../game/feedback/audio.ts'
import { followOrder, forgiving, freeHintKey, hintPlan, hintPrice, newLocks, stuckVisible, undoCost } from '../game/logic/assist.ts'
import { dailyDayOf, dayKey } from '../game/logic/daily.ts'
import {
  DAILY_UNLOCK,
  FINISHES,
  HINT_PRICE,
  THEMES,
  addCoins,
  buyFinish,
  buyTheme,
  collectPrompt,
  equipTheme,
  completeDaily,
  dailySettled,
  completeLevel,
  continueIndex,
  equipFinish,
  bankHint,
  hasFreeHint,
  isCleared,
  isUnlocked,
  liveStreak,
  spend,
  useBankedHint,
  useFreeHint,
  type FinishId,
  type Progress,
  type Reward,
  type ThemeId,
} from '../game/logic/progress.ts'
import { parOf } from '../game/logic/par.ts'
import type { Level } from '../game/logic/rules.ts'
import { act, movesAt, outOfMoves, progressOf, rewindTo, sessionWon, starMoves, startSession, undo, type Session } from '../game/logic/session.ts'
import { browserStore, loadProgress, saveProgress } from '../game/storage/save.ts'
import { SolverClient } from '../game/worker/client.ts'
import { chooseLang, setLang, t, type Lang, type TextKey } from '../i18n/index.ts'
import { createPlatform, type AdHooks } from '../platform/index.ts'
import { BoardView } from '../ui/board.ts'
import { icon } from '../ui/icons.ts'
import {
  collectionScreen,
  confirmSheet,
  hintSheet,
  levelsScreen,
  outOfMovesSheet,
  pauseSheet,
  playScreen,
  resultSheet,
  scene,
  settingsSheet,
  titleScreen,
  toast,
} from '../ui/screens.ts'

/** The campaign (Journey with the Docks levels woven in) or today's daily puzzle. */
type Track = 'campaign' | 'daily'
interface Play {
  track: Track
  list: readonly Level[]
  index: number
  level: Level
  session: Session
  board: BoardView
  /** Solver verdict for the state after N actions (index = history length). */
  checks: ('solved' | 'stuck' | 'unknown')[]
  /** locks[d]: the action that led to depth d locked a tile (only those can make a level unwinnable). */
  locks: boolean[]
  /** Depth on the current line where the level became unwinnable, once known. */
  deadFrom: number | null
  /** The dead-end banner is showing. */
  warned: boolean
  /** Moves since the last real one that only shook a tile (see onFailed). */
  failed: number
  hint: number[]
  /** Delivery order from the last hint, as colours (shown as chips). */
  order: number[]
  started: boolean
  done: boolean
  tip: string | null
  reward: Reward | null
  /** The double-coins offer of this result: one claim, locked while its ad runs. */
  doubling: 'open' | 'pending' | 'claimed'
}

const app = document.querySelector<HTMLElement>('#app')!
const store = browserStore()
let progress: Progress = loadProgress(store)
const platform = createPlatform()
const sound = new Sound()
const haptics = new Haptics()
const solver = new SolverClient()
let play: Play | null = null
let screen: 'title' | 'levels' | 'collection' | 'play' = 'title'
let demoToken = 0
let demoView: BoardView | null = null
let portrait = window.innerHeight > window.innerWidth
/** Purchases above this price ask once more. */
const CONFIRM_ABOVE = 200

const today = () => dayKey(Date.now())
/** Whole hours (at least 1) until the next daily puzzle at 00:00 UTC. */
const hoursToNextDaily = () => Math.max(1, Math.ceil((86_400_000 - (Date.now() % 86_400_000)) / 3_600_000))
const dailyOpen = () => isCleared(progress, DAILY_UNLOCK)

/** The player hears once per visit that progress is not being saved (quota full, storage blocked); play goes on. */
let saveWarned = false
function persist(): void {
  if (saveProgress(store, progress) || saveWarned) return
  saveWarned = true
  showToast(t('saveFailed'))
}

function applyTheme(): void {
  document.documentElement.dataset.theme = progress.theme
}

function applySettings(): void {
  applyTheme()
  sound.setEnabled(progress.settings.sound)
  haptics.enabled = progress.settings.vibration
  setLang(chooseLang(progress.settings.lang, platform.locale(), platform.name !== 'local'))
}

const adHooks: AdHooks = {
  started: () => sound.setAdMute(true),
  ended: () => sound.setAdMute(false),
}

function showToast(text: string): void {
  document.querySelector('.toast')?.remove()
  document.body.insertAdjacentHTML('beforeend', toast(text))
  const el = document.body.lastElementChild
  setTimeout(() => el?.remove(), 2600)
}

function updateCoins(pulse = false): void {
  document.querySelectorAll<HTMLElement>('[data-coins]').forEach((el) => {
    el.querySelector('b')!.textContent = String(progress.coins)
    el.setAttribute('aria-label', `${progress.coins} coins`)
    if (pulse) {
      el.classList.remove('pulse')
      void el.offsetWidth
      el.classList.add('pulse')
    }
  })
}

function closeSheet(): void {
  document.querySelector('[data-layer]')?.remove()
}

/** Closes a sheet over a running level (pause, out of moves, hint offer) and reports the play as going on again. */
function resumePlay(): void {
  closeSheet()
  if (play?.started && !play.done && !document.hidden) platform.gameplayStart()
}

function openSheet(html: string): void {
  closeSheet()
  app.insertAdjacentHTML('beforeend', html)
  // The primary action takes focus (Enter = Next on the result sheet), else the first button.
  const layer = document.querySelector<HTMLElement>('[data-layer]')
  ;(layer?.querySelector<HTMLElement>('.btn.primary') ?? layer?.querySelector<HTMLElement>('button'))?.focus({ preventScroll: true })
}

// ---------- title ----------

function nextJourney(): { index: number; label: string; sub: string } {
  const index = continueIndex(progress, LEVELS)
  const level = LEVELS[index]
  const fresh = Object.keys(progress.stars).length === 0
  return { index, label: fresh ? t('play') : t('continue'), sub: `${t('levelN', { n: index + 1 })}${level.mode === 'docks' ? ` · ${t('docksLevel')}` : ''}` }
}

function showTitle(): void {
  leavePlay()
  screen = 'title'
  const next = nextJourney()
  const streak = liveStreak(progress, today())
  // A clock set back before the last claimed day: shown as claimed (completeDaily would pay nothing), not as an offer.
  const settled = dailySettled(progress, today())
  app.innerHTML = titleScreen({
    progress,
    next,
    dailyOpen: dailyOpen(),
    dailySolved: settled,
    dailyLabel: progress.daily.last === today() ? t('solvedToday', { h: hoursToNextDaily() }) : settled ? t('dailyClaimed') : streak > 0 ? t('streakDays', { n: streak }) : t('streakNone'),
    streak,
    tease: noirTease(),
  })
  void runDemo()
}

/** The cover shows a Noir dock yard: until the player owns Noir, the title preview plays a small dock in Noir. */
const noirTease = () => !progress.themes.includes('noir')
const TEASE_LEVEL = 'd2'

/** The title tray plays a short level by itself, so the screen moves and shows the rule. */
async function runDemo(): Promise<void> {
  const token = ++demoToken
  const host = app.querySelector<HTMLElement>('[data-demo]')
  if (!host) return
  const level = (noirTease() ? LEVELS.find((l) => l.id === TEASE_LEVEL) : undefined) ?? LEVELS[3] ?? LEVELS[0]
  host.querySelector('.tray')?.remove()
  const view = new BoardView(host, null)
  demoView = view
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
  while (token === demoToken) {
    let session = startSession(level)
    view.load(session, progress.finish, false)
    await sleep(900)
    for (const cell of level.solution) {
      if (token !== demoToken) return
      const res = act(session, [cell])
      if (!res) break
      session = res.session
      await view.animate(res.steps, session)
      await sleep(260)
    }
    if (token !== demoToken) return
    view.wave()
    await sleep(2200)
  }
}

// ---------- play ----------

function leavePlay(): void {
  demoToken++
  if (play?.started && !play.done) platform.gameplayStop()
  play = null
  closeSheet()
}

function kickerFor(track: Track, level: Level, index: number): { kicker: string; chapter?: string; name: string } {
  if (track === 'daily') return { kicker: t('dailyTitle'), name: new Date(`${dailyDayOf(level)}T12:00:00Z`).toLocaleDateString(document.documentElement.lang, { day: 'numeric', month: 'short' }) }
  return { kicker: t(`chapter.${level.chapter}`), chapter: t('chapterN', { n: level.chapter }), name: t('levelN', { n: index + 1 }) }
}

/** "Chapter N · " is dropped on narrow screens by CSS, so the chapter name is never cut. */
function kickerHtml(label: { kicker: string; chapter?: string }): string {
  return label.chapter ? `<span class="chn">${label.chapter} · </span>${label.kicker}` : label.kicker
}

function tipFor(track: Track, level: Level, index: number): string | null {
  if (track !== 'campaign') return null
  const before = LEVELS.slice(0, index)
  // The colour-exit rule is introduced in the tray where it first appears, then the next-slot rule once.
  if (level.mode === 'docks') {
    const docksBefore = before.filter((l) => l.mode === 'docks').length
    return docksBefore === 0 ? 'tipDocks' : docksBefore === 1 ? 'tipDocksNext' : null
  }
  // The first tray where dead ends show late and undo costs (assist.ts) says so once.
  if (level.chapter === 2 && LEVELS[index - 1]?.chapter === 1) return 'tipCost'
  if (index === 0) return 'tipTap'
  if (index === 1) return 'tipSwipe'
  if (index === 2) return 'tipLock'
  if (index === 3) return 'tipOrder'
  const hasRails = (l: Level) => /[-|]/.test(l.rows.join(''))
  if (hasRails(level) && !before.some(hasRails)) return 'tipRails'
  if (level.limit && !before.some((l) => l.limit)) return 'tipLimit'
  return null
}

function openLevel(track: Track, list: readonly Level[], index: number): void {
  leavePlay()
  screen = 'play'
  const level = list[index]
  const label = kickerFor(track, level, index)
  app.innerHTML = playScreen({ kicker: kickerHtml(label), name: label.name, coins: progress.coins, hintLabel: t('hint') })
  const stage = app.querySelector<HTMLElement>('[data-stage]')!
  const board = new BoardView(stage, {
    action: (slides) => void onAction(slides),
    invalid: (cell) => onFailed(cell),
    selected: () => sound.play('select'),
  })
  board.onFit = () => alignPanels(stage, board)
  board.onStep = (step, i) => {
    sound.play('slide', i % 5)
    if (step.locks) {
      sound.play('lock')
      haptics.buzz(40)
    }
  }
  const session = startSession(level)
  play = { track, list, index, level, session, board, checks: ['solved'], locks: [false], deadFrom: null, warned: false, failed: 0, hint: [], order: [], started: false, done: false, tip: tipFor(track, level, index), reward: null, doubling: 'open' }
  board.load(session, progress.finish, portrait)
  renderHud()
  renderTip()
  if (track === 'campaign' && index === 0) board.showFinger(level.solution[0])
}

const sidePanels = window.matchMedia('(orientation: landscape) and (min-width: 640px)')

/** Landscape: the HUD and the controls sit next to the tray, not at the screen edges (transform only, no relayout). */
function alignPanels(stage: HTMLElement, board: BoardView): void {
  const screenEl = stage.closest<HTMLElement>('.play-screen')
  if (!screenEl) return
  const free = sidePanels.matches ? (stage.getBoundingClientRect().width - board.tray.getBoundingClientRect().width) / 2 : 0
  screenEl.style.setProperty('--side-gap', `${Math.max(0, Math.floor(free - 16))}px`)
}

function renderHud(): void {
  if (!play) return
  const { session, level } = play
  const moves = app.querySelector<HTMLElement>('[data-moves]')!
  const limit = level.limit
  moves.textContent = limit ? `${session.moves}/${limit}` : String(session.moves)
  moves.classList.toggle('warn', limit !== undefined && limit - session.moves <= 3)
  app.querySelector<HTMLElement>('[data-moves-label]')!.textContent = limit ? t('limit') : t('moves')
  // Undone moves from chapter 2 on still count for stars: shown next to the counter.
  const extra = app.querySelector<HTMLElement>('[data-wasted]')!
  extra.hidden = session.wasted === 0
  extra.textContent = `+${session.wasted}`
  extra.title = t('wastedHint', { n: session.wasted })
  extra.setAttribute('aria-label', t('wastedHint', { n: session.wasted }))
  const done = progressOf(session)
  app.querySelector<HTMLElement>('[data-progress]')!.textContent = `${done.done}/${done.total}`
  app.querySelector<HTMLElement>('[data-progress-label]')!.textContent = level.mode === 'docks' ? t('slots') : t('cargo')
  app.querySelector<HTMLElement>('[data-goal]')!.textContent = `${t('best')} ${parOf(level)}`
  const undoBtn = app.querySelector<HTMLButtonElement>('[data-action="undo"]')!
  undoBtn.disabled = session.history.length === 0
  const free = (hasFreeHint(progress, freeHintKey(level)) && play.track !== 'daily') || progress.bankedHints > 0
  const price = app.querySelector<HTMLElement>('[data-hint-price]')
  if (price) price.innerHTML = free ? t('free') : `<span class="coin sm" aria-hidden="true"></span>${HINT_PRICE}`
}

const chip = (colour: number) => `<i class="chip c${colour}" role="img" aria-label="${t(`colour.${colour}` as TextKey)}"></i>`

/** One banner at a time: dead end first, then the hint's delivery order, then the level tip. */
function renderTip(): void {
  const host = app.querySelector<HTMLElement>('[data-banner]')
  if (!host || !play) return
  if (play.warned) {
    host.innerHTML = `<div class="banner stuck" role="status">${t(forgiving(play.level) ? 'stuck' : 'stuckCost')} <button class="btn" data-action="undo-good">${icon('undo-2')} ${t('undoToGood')}</button></div>`
  } else if (play.order.length) {
    host.innerHTML = `<div class="banner order" role="status">${t(play.level.mode === 'docks' ? 'hintNextLocks' : 'hintOrder')} <span class="chips">${play.order.map(chip).join('<span aria-hidden="true">›</span>')}</span></div>`
  } else host.innerHTML = play.tip ? `<div class="banner tip">${t(play.tip as 'tipTap')}</div>` : ''
}

function showStuck(): void {
  if (!play || play.warned) return
  play.warned = true
  renderTip()
  sound.play('stuck')
}

/** Forgets what is known about the line beyond `depth` (after undo or rewind). */
function trimTo(p: Play, depth: number): void {
  p.checks.length = depth + 1
  p.locks.length = depth + 1
  if (p.deadFrom !== null && p.deadFrom > depth) p.deadFrom = null
  p.warned = p.warned && p.deadFrom !== null
}

async function onAction(slides: number[]): Promise<void> {
  if (!play || play.done || play.board.busy) return
  const p = play
  const res = act(p.session, slides)
  if (!res) {
    if (p.level.limit !== undefined && p.session.moves + slides.length > p.level.limit) {
      showToast(t('outOfMovesBody', { n: p.level.limit }))
      return
    }
    onFailed(slides.at(-1) ?? 0)
    return
  }
  p.failed = 0
  if (!p.started) {
    p.started = true
    platform.gameplayStart()
  }
  // Hints follow the player while they keep to the suggested route.
  const matches = p.hint.length > 0 && slides.every((cell, i) => p.hint[i] === cell)
  p.hint = matches ? p.hint.slice(slides.length) : []
  const locked = res.steps.some((s) => s.locks)
  if (locked && p.order.length) p.order = followOrder(p.order, newLocks(p.level, p.session.cells, res.session.cells))
  if (p.tip && p.tip !== 'tipLock' && p.tip !== 'tipDocks') p.tip = null
  p.session = res.session
  const depth = p.session.history.length
  p.checks.length = depth
  p.locks.length = depth
  p.locks[depth] = locked
  renderTip()
  await p.board.animate(res.steps, p.session)
  if (play !== p) return
  renderHud()
  if (sessionWon(p.session)) {
    onWin()
    return
  }
  if (outOfMoves(p.session)) {
    sound.play('stuck')
    haptics.buzz(20)
    openSheet(outOfMovesSheet(p.level.limit!))
    return
  }
  if (p.hint.length) p.board.showHint(p.hint[0])
  // A known dead line needs no solver run: only the grace before the banner.
  if (p.deadFrom !== null) {
    if (stuckVisible(p.level, p.session.moves, movesAt(p.session, p.deadFrom), false)) showStuck()
    return
  }
  // Quick players make many moves in a row; only the position they stop at is worth a solver run.
  window.clearTimeout(checkTimer)
  checkTimer = window.setTimeout(() => void checkSolvable(), 250)
}

let checkTimer = 0

/**
 * A move that only shakes a tile. On a dead line (walled-in cargo) it never adds board moves, so the grace before the
 * dead-end banner would never run out: a shake there shows the banner at once. With the check still pending, run it now.
 */
function onFailed(cell: number): void {
  const p = play
  if (!p) return
  p.board.shake(cell)
  sound.play('invalid')
  haptics.buzz(8)
  if (p.done) return
  p.failed++
  if (p.deadFrom !== null) {
    if (stuckVisible(p.level, p.session.moves, movesAt(p.session, p.deadFrom), false, p.failed)) showStuck()
    return
  }
  window.clearTimeout(checkTimer)
  void checkSolvable()
}

const solveAt = async (p: Play, session: Session, depth: number) => {
  if (p.checks[depth] === undefined || p.checks[depth] === 'unknown') {
    const cells = depth < session.history.length ? session.history[depth].cells : session.cells
    p.checks[depth] = (await solver.solve('check', p.level, cells)).status
  }
  return p.checks[depth]
}

async function checkSolvable(): Promise<void> {
  const p = play
  if (!p) return
  const session = p.session
  const depth = session.history.length
  if ((await solveAt(p, session, depth)) !== 'stuck' || play !== p || p.session !== session) return
  // Only a lock is irreversible, so the line died at the first lock whose position is already unwinnable.
  let dead = depth
  for (let d = 1; d < depth; d++) {
    if (!p.locks[d]) continue
    const status = await solveAt(p, session, d)
    if (play !== p || p.session !== session) return
    if (status === 'stuck') {
      dead = d
      break
    }
  }
  p.deadFrom = dead
  if (stuckVisible(p.level, session.moves, movesAt(session, dead), false, p.failed)) showStuck()
}

function doUndo(): void {
  const p = play
  if (!p || p.board.busy) return
  const prev = undo(p.session, undoCost(p.level, 1) > 0)
  if (!prev) return
  p.session = prev
  p.hint = []
  p.order = []
  p.failed = 0
  trimTo(p, prev.history.length)
  p.board.sync(prev)
  resumePlay()
  renderTip()
  renderHud()
  sound.play('tap')
}

/** Rewinds to the latest earlier position the solver can still finish (checked on demand, newest first). */
async function undoToGood(): Promise<void> {
  const p = play
  if (!p || p.board.busy) return
  const session = p.session
  let k = p.deadFrom !== null ? p.deadFrom - 1 : session.history.length - 1
  for (; k > 0; k--) {
    if (p.checks[k] === undefined) p.checks[k] = (await solver.solve('hint', p.level, session.history[k].cells)).status
    if (play !== p || p.session !== session) return
    if (p.checks[k] === 'solved') break
  }
  k = Math.max(0, k)
  // Back to the start is a Restart (+0); any other rewind never costs more than Restart (session.ts).
  p.session = rewindTo(session, k, undoCost(p.level, 1) > 0)
  p.hint = []
  p.order = []
  p.failed = 0
  trimTo(p, k)
  p.deadFrom = null
  p.warned = false
  p.board.sync(p.session)
  renderTip()
  renderHud()
  sound.play('tap')
}

function doRestart(): void {
  const p = play
  if (!p) return
  resumePlay()
  p.session = startSession(p.level)
  p.checks = ['solved']
  p.locks = [false]
  p.deadFrom = null
  p.warned = false
  p.failed = 0
  p.hint = []
  p.order = []
  p.board.sync(p.session)
  renderTip()
  renderHud()
}

async function requestHint(): Promise<void> {
  const p = play
  if (!p || p.done || p.board.busy) return
  if (p.hint.length) {
    p.board.showHint(p.hint[0])
    return
  }
  // Asking for help on a dead line shows the dead end for free.
  if (p.deadFrom !== null) {
    showStuck()
    return
  }
  // The chapter's free hint first, then a hint banked from a video, then coins.
  const free = p.track !== 'daily' && hasFreeHint(progress, freeHintKey(p.level))
  const banked = !free && progress.bankedHints > 0
  if (!free && !banked && progress.coins < hintPrice(1)) {
    if (platform.adsEnabled) openVideoHint()
    else showToast(t('noCoins'))
    return
  }
  await runHint(free ? 'free' : banked ? 'banked' : 'coins')
}

/** The rewarded-video offer is never shown during active play: gameplay stops when the sheet opens. */
function openVideoHint(): void {
  if (play?.started && !play.done) platform.gameplayStop()
  openSheet(hintSheet(progress.coins, true))
}

/** Shows the hint on the current board and takes its price. True when the hint was shown. */
async function runHint(paidWith: 'coins' | 'video' | 'free' | 'banked'): Promise<boolean> {
  const p = play
  if (!p) return false
  const session = p.session
  const label = app.querySelector<HTMLElement>('[data-hint-label]')
  const btn = label?.closest<HTMLElement>('.ctl')
  if (label) label.textContent = t('hintThinking')
  btn?.classList.add('busy')
  const result = await solver.solve('hint', p.level, session.cells)
  btn?.classList.remove('busy')
  if (label) label.textContent = t('hint')
  if (play !== p || p.session !== session) return false
  if (result.status === 'stuck') {
    p.checks[session.history.length] = 'stuck'
    if (p.deadFrom === null) p.deadFrom = session.history.length
    showStuck()
    return false
  }
  if (result.status !== 'solved' || result.path.length === 0) return false
  if (paidWith === 'coins') {
    const price = hintPrice(result.path.length)
    if (progress.coins < price) {
      if (platform.adsEnabled) openVideoHint()
      else showToast(t('noCoins'))
      return false
    }
    progress = spend(progress, price)!
    persist()
    updateCoins(true)
  } else if (paidWith === 'free') {
    progress = useFreeHint(progress, freeHintKey(p.level)!)
    persist()
    showToast(t('freeHintUsed'))
  } else if (paidWith === 'banked') {
    const used = useBankedHint(progress)
    if (!used) return false
    progress = used
    persist()
    showToast(t('bankedHintUsed'))
  }
  // The whole path to the next lock, one highlighted tile at a time, and the delivery order as colour chips.
  const plan = hintPlan(p.level, session.cells, result.path)
  p.hint = plan.steps
  p.order = plan.order
  p.board.showHint(p.hint[0])
  renderTip()
  renderHud()
  sound.play('select')
  return true
}

/**
 * A video hint belongs to the board it was asked on (Lightlock's rule): shown there if the player is still on it,
 * otherwise (left the level, solved it, or the hint could not be shown) banked as one free hint. Granted exactly once:
 * this is the only place the reward of this ad is handled.
 */
async function watchForHint(): Promise<void> {
  const askedOn = play
  closeSheet()
  platform.gameplayStop()
  const watched = await platform.rewarded(adHooks)
  if (play?.started && !play.done) platform.gameplayStart()
  if (!watched) {
    showToast(t('noVideo'))
    return
  }
  if (askedOn && play === askedOn && !askedOn.done && (await runHint('video'))) return
  progress = bankHint(progress)
  persist()
  if (play) renderHud()
  showToast(t('hintBanked'))
}

function onWin(): void {
  const p = play
  if (!p) return
  p.done = true
  platform.gameplayStop()
  sound.play('win')
  haptics.buzz([30, 40, 60])
  p.board.wave()
  let daily: { streak: number } | null = null
  let reward: Reward
  if (p.track === 'daily') {
    // Started before midnight, finished after: it is still the puzzle of the day it was generated for.
    const res = completeDaily(progress, dailyDayOf(p.level))
    progress = res.progress
    reward = { stars: 3, newStars: 0, firstClear: res.coins > 0, coins: res.coins, best: false, perfect: starMoves(p.session) <= p.level.opt }
    daily = { streak: res.streak }
  } else {
    const before = p.list.filter((l) => l.chapter === p.level.chapter).every((l) => isCleared(progress, l.id))
    const res = completeLevel(progress, p.level, starMoves(p.session))
    progress = res.progress
    reward = res.reward
    const after = p.list.filter((l) => l.chapter === p.level.chapter).every((l) => isCleared(progress, l.id))
    if (!before && after) platform.happytime()
  }
  p.reward = reward
  const prompt = collectPrompt(progress)
  progress = prompt.progress
  persist()
  setTimeout(() => {
    if (play !== p) return
    openSheet(resultSheet({ reward, moves: starMoves(p.session), par: parOf(p.level), daily: daily && { ...daily, hours: hoursToNextDaily(), journeyLevel: nextJourney().index + 1 }, progress, prompt: prompt.finish, canDouble: platform.adsEnabled && reward.coins > 0, hasNext: p.index + 1 < p.list.length }))
    updateCoins(reward.coins > 0)
    countUp()
    if (reward.coins > 0) setTimeout(() => sound.play('coin'), 650)
    for (let k = 0; k < reward.stars; k++) setTimeout(() => sound.play('star', k), 360 + k * 160)
  }, 750)
}

/** The coins won on the result panel count up from 0 (instantly with reduced motion). */
function countUp(): void {
  const el = document.querySelector<HTMLElement>('[data-countup]')
  if (!el) return
  const to = Number(el.dataset.countup)
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const start = performance.now() + 450
  const step = (now: number) => {
    const k = Math.min(1, Math.max(0, (now - start) / 600))
    el.textContent = `+${Math.round(to * (1 - (1 - k) ** 3))}`
    if (k < 1 && el.isConnected) requestAnimationFrame(step)
  }
  el.textContent = '+0'
  requestAnimationFrame(step)
}

async function nextLevel(): Promise<void> {
  const p = play
  if (!p) return
  const next = p.index + 1
  if (next >= p.list.length) {
    showLevels()
    return
  }
  // Midgame ads only between levels, never in the first minutes (the platform also enforces its own gap).
  if (p.track === 'campaign' && next >= 4) await platform.midgame(adHooks)
  openLevel(p.track, p.list, next)
}

async function doubleCoins(): Promise<void> {
  const p = play
  if (!p?.reward || p.doubling !== 'open') return
  // Taken before the ad: a second tap while it runs must not claim the same result again.
  p.doubling = 'pending'
  const button = document.querySelector<HTMLButtonElement>('[data-action="double"]')
  if (button) button.disabled = true
  const watched = await platform.rewarded(adHooks)
  if (!watched) {
    p.doubling = 'open'
    if (button) button.disabled = false
    showToast(t('noVideo'))
    return
  }
  p.doubling = 'claimed'
  progress = addCoins(progress, p.reward.coins)
  persist()
  updateCoins(true)
  sound.play('coin')
  document.querySelector('[data-action="double"]')?.remove()
}

async function openDaily(): Promise<void> {
  if (!dailyOpen()) {
    showToast(t('unlockAt', { n: 5 }))
    return
  }
  const level = await solver.daily(today())
  openLevel('daily', [level], 0)
}

// ---------- lists ----------

function showLevels(): void {
  leavePlay()
  screen = 'levels'
  const next = LEVELS[continueIndex(progress, LEVELS)]
  const current = isCleared(progress, next.id) ? '' : next.id
  app.innerHTML = levelsScreen(progress, LEVELS, current)
  app.querySelector('.lvlbtn.current')?.scrollIntoView({ block: 'center' })
}

function showCollection(): void {
  leavePlay()
  screen = 'collection'
  app.innerHTML = collectionScreen(progress, LEVELS)
}

function setSetting(key: string, value: string): void {
  const s = { ...progress.settings }
  if (key === 'sound') s.sound = value === 'on'
  if (key === 'vibration') s.vibration = value === 'on'
  if (key === 'lang') s.lang = value === 'auto' ? null : (value as Lang)
  progress = { ...progress, settings: s }
  persist()
  applySettings()
  // Re-render what is on screen in the new language or state.
  const inPause = play !== null
  if (screen === 'title') showTitle()
  if (screen === 'levels') showLevels()
  if (screen === 'collection') showCollection()
  if (screen === 'play' && play) {
    const label = kickerFor(play.track, play.level, play.index)
    app.querySelector('[data-kicker]')!.innerHTML = kickerHtml(label)
    app.querySelector('[data-name]')!.textContent = label.name
    renderHud()
  }
  openSheet(inPause ? pauseSheet(progress) : settingsSheet(progress))
}

// ---------- input ----------

app.addEventListener('click', (event) => {
  const target = (event.target as HTMLElement).closest<HTMLElement>('[data-action]')
  if (!target) {
    if ((event.target as HTMLElement).matches('[data-layer]') && play && !play.done) resumePlay()
    return
  }
  const { action, id, value, key } = target.dataset
  if (action !== 'set') sound.play('tap')
  switch (action) {
    case 'continue': {
      const n = nextJourney()
      openLevel('campaign', LEVELS, n.index)
      break
    }
    case 'daily': void openDaily(); break
    case 'levels': showLevels(); break
    case 'open': {
      const index = LEVELS.findIndex((l) => l.id === id)
      if (index >= 0 && isUnlocked(progress, LEVELS, index)) openLevel('campaign', LEVELS, index)
      break
    }
    case 'collection': showCollection(); break
    case 'settings': openSheet(settingsSheet(progress)); break
    case 'set': if (key && value) setSetting(key, value); break
    case 'close': resumePlay(); break
    case 'home': showTitle(); break
    case 'pause':
      if (play?.started && !play.done) platform.gameplayStop()
      openSheet(pauseSheet(progress))
      break
    case 'undo': doUndo(); break
    case 'undo-good': void undoToGood(); break
    case 'restart': doRestart(); break
    case 'hint': void requestHint(); break
    case 'hint-coins': resumePlay(); void runHint('coins'); break
    case 'hint-video': void watchForHint(); break
    case 'next': void nextLevel(); break
    case 'replay': if (play) openLevel(play.track, play.list, play.index); break
    case 'double': void doubleCoins(); break
    case 'buy': {
      const price = FINISHES.find((f) => f.id === id)?.price ?? 0
      if (price > CONFIRM_ABOVE && target.dataset.ok !== '1') {
        openSheet(confirmSheet(t(`finish.${id}`), price, 'buy', id!))
        break
      }
      const bought = buyFinish(progress, id as FinishId)
      if (bought) {
        progress = bought
        persist()
        sound.play('coin')
        showCollection()
      }
      break
    }
    case 'equip':
      progress = equipFinish(progress, id as FinishId)
      persist()
      showCollection()
      break
    case 'buy-theme': {
      const price = THEMES.find((f) => f.id === id)?.price ?? 0
      if (price > CONFIRM_ABOVE && target.dataset.ok !== '1') {
        openSheet(confirmSheet(t(`theme.${id}` as TextKey), price, 'buy-theme', id!))
        break
      }
      const bought = buyTheme(progress, id as ThemeId)
      if (bought) {
        progress = bought
        persist()
        applyTheme()
        sound.play('coin')
        showCollection()
      }
      break
    }
    case 'theme':
      progress = equipTheme(progress, id as ThemeId)
      persist()
      applyTheme()
      showCollection()
      break
  }
})

// iOS resumes Web Audio only inside touchend or click (CrazyGames technical requirements).
for (const type of ['pointerdown', 'touchend', 'click'] as const) document.addEventListener(type, () => sound.unlock(), { capture: true })
document.addEventListener('keydown', (event) => {
  sound.unlock()
  if (screen !== 'play' || !play) return
  const layer = document.querySelector('[data-layer]')
  if (layer) {
    if (event.key === 'Escape' && !play.done) resumePlay()
    return
  }
  const dirs: Record<string, 'up' | 'down' | 'left' | 'right'> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }
  const wasd: Record<string, 'up' | 'down' | 'left' | 'right'> = { w: 'up', s: 'down', a: 'left', d: 'right' }
  const k = event.key.length === 1 ? event.key.toLowerCase() : event.key
  if (dirs[k]) {
    event.preventDefault()
    play.board.key(dirs[k], event.shiftKey)
  } else if (wasd[k]) {
    play.board.key(wasd[k], true)
  } else if (k === 'Tab') {
    event.preventDefault()
    play.board.cycleSelection()
  } else if (k === 'z' || k === 'Backspace') {
    doUndo()
  } else if (k === 'r') {
    doRestart()
  } else if (k === 'h') {
    void requestHint()
  } else if (k === 'p') {
    if (play.started && !play.done) platform.gameplayStop()
    openSheet(pauseSheet(progress))
  }
})

window.addEventListener('resize', () => {
  const now = window.innerHeight > window.innerWidth
  if (play && now !== portrait) {
    portrait = now
    play.board.load(play.session, progress.finish, portrait)
    if (play.hint.length) play.board.showHint(play.hint[0])
  } else {
    portrait = now
    play?.board.fit()
  }
  if (screen === 'title') demoView?.fit()
})

async function boot(): Promise<void> {
  // The portal SDK may take up to its time limit: show the logo and a spinner instead of an empty scene.
  app.innerHTML = `<main class="screen boot" aria-busy="true">${scene()}<h1 class="logo"><span>Lock</span><em>stone</em></h1><div class="spinner" role="progressbar" aria-label="${t('loading')}"></div></main>`
  await platform.init()
  platform.loadingStart()
  applySettings()
  sound.setPortalMute(platform.forcedMute())
  platform.onForcedMuteChange((muted) => sound.setPortalMute(muted))
  showTitle()
  platform.loadingStop()
}

if (import.meta.env.DEV) {
  ;(window as unknown as { __lockstone: unknown }).__lockstone = {
    state: () => ({ screen, level: play?.level.id ?? null, moves: play?.session.moves ?? 0, won: play ? sessionWon(play.session) : false, silent: sound.silent }),
    progress: () => progress,
  }
}

void boot()

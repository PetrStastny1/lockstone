// Accessible DOM board: renders a session, animates steps and turns taps, drags and arrows into actions.
import { COLOUR, DIRS, GAP, RAIL_H, RAIL_V, WALL, colourOf, exitSide, gapOf, lineMoves, lockedMask, neighbour, smartMoves, type Dir, type Level } from '../game/logic/rules.ts'
import type { Session, Step } from '../game/logic/session.ts'
import type { FinishId } from '../game/logic/progress.ts'
import { icon } from './icons.ts'

export interface BoardHandlers {
  /** The player asked for these slides; the owner validates and animates them. */
  action(slides: number[]): void
  invalid(cell: number): void
  selected(): void
}

const ROT: Record<Dir, string> = { right: '0deg', down: '90deg', left: '180deg', up: '-90deg' }
const SWAP: Record<Dir, Dir> = { up: 'left', left: 'up', down: 'right', right: 'down' }
const OPPOSITE: Record<Dir, Dir> = { up: 'down', down: 'up', left: 'right', right: 'left' }
const COLOURS = ['var(--c0)', 'var(--c1)', 'var(--c2)', 'var(--c0)']
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

export class BoardView {
  readonly tray: HTMLElement
  private well: HTMLElement
  private session!: Session
  private transposed = false
  private tiles = new Map<number, HTMLElement>()
  private gapEl: HTMLElement | null = null
  private selectedCell = -1
  private drag: { cell: number; x: number; y: number; pointer: number; used: boolean } | null = null
  private hintCell = -1
  busy = false
  /** Called after every fit, so the page can place panels next to the tray. */
  onFit: (() => void) | null = null
  private readonly reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  private host: HTMLElement
  private handlers: BoardHandlers | null

  constructor(host: HTMLElement, handlers: BoardHandlers | null) {
    this.host = host
    this.handlers = handlers
    this.tray = document.createElement('div')
    this.tray.className = 'tray board'
    this.well = document.createElement('div')
    this.well.className = 'well'
    this.tray.append(this.well)
    host.append(this.tray)
    new ResizeObserver(() => this.fit()).observe(host)
    if (handlers) {
      this.tray.addEventListener('pointerdown', (e) => this.down(e))
      this.tray.addEventListener('pointermove', (e) => this.move(e))
      this.tray.addEventListener('pointerup', (e) => this.up(e))
      this.tray.addEventListener('pointercancel', () => (this.drag = null))
    }
  }

  private get level(): Level {
    return this.session.level
  }

  private view(cell: number): [number, number] {
    const x = cell % this.level.w
    const y = (cell - x) / this.level.w
    return this.transposed ? [y, x] : [x, y]
  }

  private toLogical(dir: Dir): Dir {
    return this.transposed ? SWAP[dir] : dir
  }

  private toView(dir: Dir): Dir {
    return this.transposed ? SWAP[dir] : dir
  }

  load(session: Session, finish: FinishId, portrait: boolean): void {
    this.session = session
    this.transposed = portrait && session.level.w > session.level.h
    this.selectedCell = -1
    this.hintCell = -1
    this.tray.className = `tray board finish-${finish}${session.level.mode === 'docks' ? ' docks' : ''}`
    const vw = this.transposed ? session.level.h : session.level.w
    const vh = this.transposed ? session.level.w : session.level.h
    this.tray.style.setProperty('--w', String(vw))
    this.tray.style.setProperty('--h', String(vh))
    this.well.replaceChildren()
    this.tiles.clear()
    const { level } = session
    const start = session.cells
    const marks: string[] = []
    start.forEach((v, cell) => {
      const [x, y] = this.view(cell)
      if (v === WALL) marks.push(`<div class="cellmark wall" style="--x:${x};--y:${y}"></div>`)
    })
    level.targets?.forEach((pad, c) => {
      const [x, y] = this.view(pad)
      marks.push(`<div class="padfill" style="--x:${x};--y:${y};--pad:${COLOURS[c]}"></div>`)
    })
    // Docks: each lane is a run of coloured sockets in the tray itself (seen around and under the tiles), numbered
    // in fill order, with its exit as a gate in the rim. Nothing is drawn across other tiles.
    const above: string[] = []
    level.lanes?.forEach((lane, c) => {
      lane.forEach((slot, k) => {
        const [x, y] = this.view(slot)
        marks.push(`<div class="socket" data-socket="${slot}" style="--x:${x};--y:${y};--lane:${COLOURS[c]}"></div>`)
        above.push(`<div class="slotno" data-slotno="${slot}" style="--x:${x};--y:${y};--lane:${COLOURS[c]}">${k + 1}</div>`)
      })
      above.push(`<div class="slotring" data-ring="${c}" style="--lane:${COLOURS[c]}"><i></i></div>`)
      marks.push(this.exitMark(c))
    })
    this.well.insertAdjacentHTML('beforeend', marks.join(''))
    this.gapEl = document.createElement('div')
    this.gapEl.className = 'gapcell'
    this.gapEl.setAttribute('aria-hidden', 'true')
    this.well.append(this.gapEl)
    session.ids.forEach((id, cell) => {
      if (id < 0) return
      const el = document.createElement('div')
      el.className = this.tileClass(start[cell])
      el.dataset.id = String(id)
      el.innerHTML = `<div class="face"></div><b class="lockmark">${icon('lock')}</b>`
      this.tiles.set(id, el)
      this.well.append(el)
    })
    level.targets?.forEach((pad, c) => {
      const [x, y] = this.view(pad)
      this.well.insertAdjacentHTML('beforeend', `<div class="pad" data-bracket="${c}" style="--x:${x};--y:${y};--pad:${COLOURS[c]}"><i></i></div>`)
    })
    this.well.insertAdjacentHTML('beforeend', above.join(''))
    this.sync(session)
    this.fit()
  }

  /** The exit: a gate in the tray rim beside slot 1, with a chevron pointing out. It stays inside the rim. */
  private exitMark(colour: number): string {
    const slot = this.level.lanes![colour][0]
    const [vx, vy] = this.view(slot)
    const vside = this.toView(exitSide(this.level, colour))
    const along = vside === 'left' || vside === 'right' ? `top:calc(${vy} * var(--cell) + var(--cell) * .14);height:calc(var(--cell) * .72)` : `left:calc(${vx} * var(--cell) + var(--cell) * .14);width:calc(var(--cell) * .72)`
    const across =
      vside === 'left' ? 'left:calc(var(--pad) * -1 + 2px)'
      : vside === 'right' ? `left:calc(${vx + 1} * var(--cell) + 2px)`
      : vside === 'up' ? 'top:calc(var(--pad) * -1 + 2px)'
      : `top:calc(${vy + 1} * var(--cell) + 2px)`
    return `<div class="exit ${vside === 'left' || vside === 'right' ? 'v' : 'h'}" data-exit="${colour}" style="${along};${across};--lane:${COLOURS[colour]};--rot:${ROT[vside]}">${icon('chevron-right')}</div>`
  }

  private tileClass(v: number): string {
    const c = colourOf(v)
    if (c >= 0) return `tile c${c}${this.level.mode === 'journey' ? ' cargo' : ''}`
    // Grooves follow the axis the tile moves along, as seen on screen.
    if (v === RAIL_H) return `tile ${this.transposed ? 'groove-y' : 'groove-x'}`
    if (v === RAIL_V) return `tile ${this.transposed ? 'groove-x' : 'groove-y'}`
    return 'tile'
  }

  private placeGap(cell: number): void {
    if (!this.gapEl || cell < 0) return
    const [x, y] = this.view(cell)
    this.gapEl.style.setProperty('--x', String(x))
    this.gapEl.style.setProperty('--y', String(y))
  }

  /** Puts every tile where the session says, without animation. */
  sync(session: Session): void {
    this.session = session
    this.placeGap(gapOf(session.cells))
    const locked = lockedMask(session.level, session.cells)
    session.ids.forEach((id, cell) => {
      if (id < 0) return
      const el = this.tiles.get(id)
      if (!el) return
      const [x, y] = this.view(cell)
      el.style.setProperty('--x', String(x))
      el.style.setProperty('--y', String(y))
      el.dataset.cell = String(cell)
      el.classList.toggle('locked', locked[cell] === 1)
      el.classList.remove('selected', 'hinted')
      el.setAttribute('aria-label', this.describe(session.cells[cell], locked[cell] === 1))
    })
    this.well.querySelectorAll<HTMLElement>('[data-bracket]').forEach((el) => {
      const c = Number(el.dataset.bracket)
      el.classList.toggle('done', locked[this.level.targets![c]] === 1)
    })
    this.well.querySelectorAll<HTMLElement>('[data-slotno]').forEach((el) => el.classList.toggle('filled', locked[Number(el.dataset.slotno)] === 1))
    this.well.querySelectorAll<HTMLElement>('[data-socket]').forEach((el) => el.classList.toggle('filled', locked[Number(el.dataset.socket)] === 1))
    session.level.lanes?.forEach((lane, c) => {
      const next = lane.find((slot) => !locked[slot])
      const ring = this.well.querySelector<HTMLElement>(`[data-ring="${c}"]`)
      if (!ring) return
      ring.hidden = next === undefined
      if (next === undefined) return
      const [x, y] = this.view(next)
      ring.style.setProperty('--x', String(x))
      ring.style.setProperty('--y', String(y))
    })
    this.clearOverlays()
  }

  private describe(v: number, locked: boolean): string {
    const c = colourOf(v)
    const kind = c >= 0 ? ['amber', 'teal', 'indigo', 'amber'][c] : v === RAIL_H ? 'sideways rail' : v === RAIL_V ? 'up-down rail' : 'stone'
    return `${kind} tile${locked ? ', locked' : ''}`
  }

  private clearOverlays(): void {
    this.well.querySelectorAll('.arrow, .hintarrow, .finger').forEach((el) => el.remove())
    this.selectedCell = -1
    this.hintCell = -1
  }

  fit(): void {
    if (!this.session) return
    const rect = this.host.getBoundingClientRect()
    const pad = parseFloat(getComputedStyle(this.tray).paddingLeft) || 12
    const vw = Number(this.tray.style.getPropertyValue('--w'))
    const vh = Number(this.tray.style.getPropertyValue('--h'))
    const style = getComputedStyle(this.host)
    const availW = rect.width - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) - pad * 2
    const availH = rect.height - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom) - pad * 2
    // Cells grow with the interface scale, so tablets and large screens are not left with a small tray.
    const cap = 11.25 * parseFloat(getComputedStyle(document.documentElement).fontSize)
    const cell = Math.max(28, Math.floor(Math.min(availW / vw, availH / vh, cap)))
    this.tray.style.setProperty('--cell', `${cell}px`)
    this.onFit?.()
  }

  cellSize(): number {
    return parseFloat(this.tray.style.getPropertyValue('--cell')) || 60
  }

  async animate(steps: Step[], session: Session): Promise<void> {
    this.busy = true
    this.clearOverlays()
    this.tiles.forEach((el) => el.classList.remove('selected', 'hinted'))
    const fast = steps.length > 1
    for (const [i, step] of steps.entries()) {
      const el = this.tiles.get(step.id)
      if (!el) continue
      const [x, y] = this.view(step.to)
      el.classList.toggle('fast', fast)
      el.style.setProperty('--x', String(x))
      el.style.setProperty('--y', String(y))
      this.placeGap(step.from)
      this.onStep?.(step, i)
      await wait(this.reduced ? 0 : fast ? 72 : 112)
      if (step.locks) {
        el.classList.add('locked')
        this.lockEffect(step.to, colourOf(session.cells[step.to]))
        if (i < steps.length - 1) await wait(120)
      }
    }
    this.tiles.forEach((el) => el.classList.remove('fast'))
    this.sync(session)
    this.busy = false
  }

  onStep: ((step: Step, index: number) => void) | null = null

  lockEffect(cell: number, colour: number): void {
    const [x, y] = this.view(cell)
    const id = this.session.ids[cell]
    const el = id >= 0 ? this.tiles.get(id) : undefined
    el?.classList.remove('just-locked')
    void el?.offsetWidth
    el?.classList.add('just-locked')
    this.tray.classList.remove('nudge')
    void this.tray.offsetWidth
    this.tray.classList.add('nudge')
    if (this.reduced) return
    const size = this.cellSize()
    const ring = document.createElement('div')
    ring.className = 'ring'
    ring.style.cssText = `--x:${x};--y:${y}`
    this.well.append(ring)
    const sparks: HTMLElement[] = [ring]
    for (let k = 0; k < 22; k++) {
      const p = document.createElement('i')
      p.className = 'burst'
      const angle = (k / 22) * Math.PI * 2
      const dist = size * (0.55 + (k % 3) * 0.18)
      p.style.cssText = `--px:${(x + 0.5) * size}px;--py:${(y + 0.5) * size}px;--bx:${Math.cos(angle) * dist}px;--by:${Math.sin(angle) * dist}px;--spark:${k % 3 === 0 ? 'var(--brass)' : COLOURS[Math.max(0, colour)]}`
      this.well.append(p)
      sparks.push(p)
    }
    setTimeout(() => sparks.forEach((s) => s.remove()), 650)
  }

  /** Celebration over every locked tile, in reading order. */
  wave(): void {
    const locked = lockedMask(this.level, this.session.cells)
    let k = 0
    this.session.ids.forEach((id, cell) => {
      if (id < 0 || !locked[cell]) return
      const el = this.tiles.get(id)
      if (!el) return
      el.style.setProperty('--delay', `${k++ * 60}ms`)
      el.classList.remove('wave')
      void el.offsetWidth
      el.classList.add('wave')
    })
  }

  shake(cell: number): void {
    const id = this.session.ids[cell]
    const el = id >= 0 ? this.tiles.get(id) : undefined
    if (!el) return
    el.classList.remove('shake')
    void el.offsetWidth
    el.classList.add('shake')
  }

  showHint(cell: number): void {
    this.clearOverlays()
    const id = this.session.ids[cell]
    const el = this.tiles.get(id)
    if (!el) return
    el.classList.add('hinted')
    this.hintCell = cell
    const gap = gapOf(this.session.cells)
    const dir = DIRS.find((d) => neighbour(this.level.w, this.level.h, cell, d) === gap)
    if (!dir) return
    const vdir = this.toView(dir)
    const [x, y] = this.view(cell)
    const off = this.cellSize() * 0.5
    const dx = vdir === 'left' ? -off : vdir === 'right' ? off : 0
    const dy = vdir === 'up' ? -off : vdir === 'down' ? off : 0
    this.well.insertAdjacentHTML('beforeend', `<div class="hintarrow" style="--x:${x};--y:${y};--rot:${ROT[vdir]};--dx:${dx * 0.5}px;--dy:${dy * 0.5}px;translate:${dx}px ${dy}px">${icon('chevron-right')}</div>`)
  }

  clearHint(): void {
    if (this.hintCell < 0) return
    this.tiles.forEach((el) => el.classList.remove('hinted'))
    this.well.querySelectorAll('.hintarrow').forEach((el) => el.remove())
    this.hintCell = -1
  }

  showFinger(cell: number): void {
    const [x, y] = this.view(cell)
    this.well.insertAdjacentHTML('beforeend', `<div class="finger" style="--x:${x};--y:${y}"></div>`)
  }

  // ---- input ----

  private cellAt(target: EventTarget | null): number {
    const tile = (target as HTMLElement | null)?.closest<HTMLElement>('.tile')
    return tile?.dataset.cell ? Number(tile.dataset.cell) : -1
  }

  private down(e: PointerEvent): void {
    if (this.busy || (e.target as HTMLElement).closest('.arrow')) return
    const cell = this.cellAt(e.target)
    if (cell < 0) {
      this.select(-1)
      return
    }
    this.drag = { cell, x: e.clientX, y: e.clientY, pointer: e.pointerId, used: false }
    this.tray.setPointerCapture(e.pointerId)
  }

  private move(e: PointerEvent): void {
    const d = this.drag
    if (!d || d.used || d.pointer !== e.pointerId) return
    const dx = e.clientX - d.x
    const dy = e.clientY - d.y
    const threshold = Math.max(14, this.cellSize() * 0.22)
    if (Math.hypot(dx, dy) < threshold) return
    d.used = true
    const vdir: Dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up'
    this.smart(d.cell, this.toLogical(vdir))
  }

  private up(e: PointerEvent): void {
    const d = this.drag
    this.drag = null
    if (!d || d.used || d.pointer !== e.pointerId) return
    this.tap(d.cell)
  }

  tap(cell: number): void {
    if (this.busy || !this.handlers) return
    const { cells, level } = this.session
    const locked = lockedMask(level, cells)
    if (locked[cell] || cells[cell] === GAP || cells[cell] === WALL) {
      this.handlers.invalid(cell)
      return
    }
    const line = lineMoves(level, cells, cell)
    if (line) {
      this.handlers.action(line)
      return
    }
    this.select(cell === this.selectedCell ? -1 : cell)
  }

  /** Smart move of the tile at `cell` one step in logical `dir`. */
  smart(cell: number, dir: Dir): void {
    if (this.busy || !this.handlers) return
    const route = smartMoves(this.level, this.session.cells, cell, dir)
    if (route) this.handlers.action(route)
    else this.handlers.invalid(cell)
  }

  select(cell: number): void {
    this.well.querySelectorAll('.arrow').forEach((el) => el.remove())
    this.tiles.forEach((el) => el.classList.remove('selected'))
    this.selectedCell = -1
    if (cell < 0) return
    const dirs = DIRS.filter((d) => smartMoves(this.level, this.session.cells, cell, d))
    if (!dirs.length) {
      this.handlers?.invalid(cell)
      return
    }
    this.selectedCell = cell
    this.tiles.get(this.session.ids[cell])?.classList.add('selected')
    const [x, y] = this.view(cell)
    const off = this.cellSize() * 0.62
    for (const dir of dirs) {
      const vdir = this.toView(dir)
      const dx = vdir === 'left' ? -off : vdir === 'right' ? off : 0
      const dy = vdir === 'up' ? -off : vdir === 'down' ? off : 0
      const btn = document.createElement('button')
      btn.className = 'arrow'
      btn.setAttribute('aria-label', `Move ${vdir}`)
      btn.dataset.dir = dir
      btn.style.cssText = `--x:${x};--y:${y};--rot:${ROT[vdir]};translate:${dx}px ${dy}px`
      btn.innerHTML = icon('chevron-right')
      btn.addEventListener('click', (e) => {
        e.stopPropagation()
        this.smart(cell, dir)
      })
      this.well.append(btn)
    }
    this.handlers?.selected()
  }

  /** Keyboard: an arrow slides the tile on the far side of the gap into it; with `selectedMove` the selected tile steps. */
  key(viewDir: Dir, selectedMove: boolean): void {
    if (this.busy || !this.handlers) return
    const dir = this.toLogical(viewDir)
    if (selectedMove) {
      if (this.selectedCell < 0) this.cycleSelection()
      if (this.selectedCell >= 0) this.smart(this.selectedCell, dir)
      return
    }
    const gap = gapOf(this.session.cells)
    const from = neighbour(this.level.w, this.level.h, gap, OPPOSITE[dir])
    if (from < 0) return
    this.handlers.action([from])
  }

  cycleSelection(): void {
    const { cells, level } = this.session
    const locked = lockedMask(level, cells)
    const candidates: number[] = []
    cells.forEach((v, cell) => {
      if (v >= COLOUR && !locked[cell]) candidates.push(cell)
    })
    if (!candidates.length) return
    const next = candidates.find((c) => c > this.selectedCell) ?? candidates[0]
    this.select(next)
  }

  hasSelection(): boolean {
    return this.selectedCell >= 0
  }

  destroy(): void {
    this.tray.remove()
  }
}

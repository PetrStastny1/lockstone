// Screen and sheet markup. Buttons carry data-action; the app controller handles them.
import { chaptersOf } from '../content/index.ts'
import { FINISHES, HINT_PRICE, THEMES, isUnlocked, nextFinish, seals, totalStars, type FinishId, type Progress, type Reward } from '../game/logic/progress.ts'
import type { Level } from '../game/logic/rules.ts'
import { t } from '../i18n/index.ts'
import { icon, type IconName } from './icons.ts'

const coin = (sm = false) => `<span class="coin${sm ? ' sm' : ''}" aria-hidden="true"></span>`
export const starRow = (n: number, cls = 'stars') =>
  `<span class="${cls}" aria-label="${n}/3">${[1, 2, 3].map((k) => `<i class="star${k <= n ? ' on' : ''}"></i>`).join('')}</span>`

export function coinsPill(coins: number): string {
  return `<div class="pill coins" data-coins aria-label="${coins} coins">${coin()}<b>${coins}</b></div>`
}

export interface TitleModel {
  progress: Progress
  next: { label: string; sub: string }
  dailyOpen: boolean
  dailyLabel: string
  /** Today's puzzle is solved: the tile shows a check and the countdown. */
  dailySolved: boolean
  /** Days in the live streak (badge on the Daily button). */
  streak: number
  /** The preview board plays in Noir (the cover's look) for a player who does not own Noir yet. */
  tease: boolean
}

/** The scene behind every screen: dusk sky, harbour water and a few drifting stones (CSS only, no images). */
export const scene = () => `<div class="scene" aria-hidden="true"><i class="sky"></i><i class="sea"></i><i class="drift d1"></i><i class="drift d2"></i><i class="drift d3"></i></div>`

/** A chunky round icon button with a caption under it. */
const roundBtn = (action: string, name: IconName, caption: string, badge = '', cls = '', label = caption) =>
  `<button class="roundbtn ${cls}" data-action="${action}" aria-label="${label}"><span class="knob">${icon(name)}${badge}</span><small>${caption}</small></button>`

export function titleScreen(m: TitleModel): string {
  const daily = !m.dailyOpen
    ? roundBtn('daily', 'calendar', t('daily'), `<span class="bubble">${icon('lock', 'sm')}</span>`, 'locked', `${t('daily')} · ${t('unlockAt', { n: 5 })}`)
    : roundBtn('daily', 'calendar', m.dailySolved ? m.dailyLabel : t('daily'), m.dailySolved ? `<span class="bubble ok">${icon('check', 'sm')}</span>` : m.streak > 0 ? `<span class="bubble hot">${m.streak}</span>` : '', '', `${t('daily')} · ${m.dailyLabel}`)
  return `
  <main class="screen title-screen">
    ${scene()}
    <header class="topbar">
      ${coinsPill(m.progress.coins)}
      <span class="grow"></span>
      <button class="iconbtn" data-action="collection" aria-label="${t('collection')}">${icon('gem')}</button>
      <button class="iconbtn" data-action="settings" aria-label="${t('settings')}">${icon('settings')}</button>
    </header>
    <section class="hero">
      <h1 class="logo"><span>Lock</span><em>stone</em></h1>
      <p class="tagline">${t('tagline')}</p>
    </section>
    <section class="stage" data-demo${m.tease ? ` data-theme="noir"><p class="tease">${icon('gem')}${t('noirTease')}</p>` : '>'}</section>
    <nav class="menu">
      <button class="btn primary play" data-action="continue">${icon('play')}<span class="label"><span>${m.next.label}</span><span class="sub">${m.next.sub}</span></span></button>
      <div class="row">
        ${daily}
        ${roundBtn('levels', 'map', t('levels'), totalStars(m.progress) > 0 ? `<span class="starcount" aria-hidden="true"><i class="star on"></i>${totalStars(m.progress)}</span>` : '', '', `${t('levels')} · ${totalStars(m.progress)} ★`)}
      </div>
    </nav>
  </main>`
}

export interface PlayModel {
  kicker: string
  name: string
  coins: number
  hintLabel: string
}

export function playScreen(m: PlayModel): string {
  return `
  <main class="screen play-screen">
    ${scene()}
    <header class="topbar">
      <button class="iconbtn" data-action="pause" aria-label="${t('pause')}">${icon('pause')}</button>
      <div class="lvl"><span class="kicker" data-kicker>${m.kicker}</span><span class="lvlname" data-name>${m.name}</span></div>
      ${coinsPill(m.coins)}
    </header>
    <section class="hud">
      <div class="stat hudbadge">${icon('footprints')}<span class="sr" data-moves-label>${t('moves')}</span><span class="movesline"><b data-moves>0</b><small class="wasted" data-wasted hidden></small></span></div>
      <div class="goal hudbadge"><span data-goal-stars>${starRow(3)}</span><span class="k" data-goal></span></div>
      <div class="stat hudbadge">${icon('lock')}<span class="sr" data-progress-label>${t('cargo')}</span><b data-progress>0/0</b></div>
    </section>
    <div data-banner></div>
    <section class="stage" data-stage></section>
    <footer class="controls">
      <button class="ctl" data-action="undo" aria-label="${t('undo')}" title="${t('undo')}">${icon('undo-2')}<span class="sr">${t('undo')}</span></button>
      <button class="ctl" data-action="restart" aria-label="${t('restart')}" title="${t('restart')}">${icon('rotate-ccw')}<span class="sr">${t('restart')}</span></button>
      <button class="ctl hint" data-action="hint" aria-label="${m.hintLabel}" title="${m.hintLabel}">${icon('lightbulb')}<span class="sr" data-hint-label>${m.hintLabel}</span><span class="price" data-hint-price>${coin(true)}${HINT_PRICE}</span></button>
    </footer>
    <p class="keys">${t('keys')}</p>
  </main>`
}

export function sheet(title: string, body: string, opts: { close?: boolean; cls?: string } = {}): string {
  return `
  <div class="layer" data-layer>
    <section class="sheet ${opts.cls ?? ''}" role="dialog" aria-modal="true" aria-label="${title}">
      ${opts.close === false ? '' : `<button class="iconbtn close" data-action="close" aria-label="${t('close')}">${icon('x')}</button>`}
      <h2><span>${title}</span></h2>
      ${body}
    </section>
  </div>`
}

export interface ResultModel {
  reward: Reward
  moves: number
  par: number
  /** Daily result: streak, hours to the next puzzle and the Journey level to continue with. */
  daily: { streak: number; hours: number; journeyLevel: number } | null
  progress: Progress
  /** Finish announced as ready to collect (once per finish). */
  prompt: FinishId | null
  canDouble: boolean
  hasNext: boolean
}

/** Result: a centred celebration panel with a ribbon, big stars (the middle one larger), a coin count-up and a big Next. */
export function resultSheet(m: ResultModel): string {
  const next = nextFinish(m.progress)
  // "Ready to collect" shows once per finish (the prompt); after that the bar stays quiet until it is bought.
  const bar = m.prompt
    ? `<div class="progressbar"><div class="bar"><i style="--p:100%"></i></div><button class="btn ghost" data-action="collection">${icon('gem')} ${t('finishReady', { name: t(`finish.${m.prompt}`) })}</button></div>`
    : next && m.progress.coins >= next.price
    ? ''
    : next
    ? `<div class="progressbar"><div class="bar"><i style="--p:${Math.min(100, Math.round((m.progress.coins / next.price) * 100))}%"></i></div><small>${t('toNext', { have: Math.min(m.progress.coins, next.price), price: next.price, name: t(`finish.${next.id}`) })}</small></div>`
    : `<div class="progressbar"><small>${t('allFinishes')}</small></div>`
  const burst = `<span class="starburst" aria-hidden="true">${Array.from({ length: 14 }, (_, k) => `<i style="--a:${Math.round((k / 14) * 360)}deg;--d:${4.5 + (k % 3) * 1.2}rem;--delay:${200 + m.reward.stars * 160}ms"></i>`).join('')}</span>`
  const stars = `<div class="bigstars" aria-label="${m.reward.stars}/3"><span class="sunburst" aria-hidden="true"></span>${[1, 2, 3].map((k) => `<i class="star${k <= m.reward.stars ? ' on' : ''}" style="--delay:${200 + k * 180}ms"></i>`).join('')}${m.reward.stars === 3 ? burst : ''}</div>`
  const badge = m.reward.perfect && !m.daily ? ` <span class="badge">${t('perfect')}</span>` : m.reward.best && !m.reward.firstClear ? ` <span class="badge">${t('newBest')}</span>` : ''
  const line = `<div class="result-line">${icon('footprints', 'sm')} ${t('movesOf', { moves: m.moves, opt: m.par })}${badge}</div>`
  const streak = m.daily ? `<div class="result-line">${icon('flame')} ${t('streakDays', { n: m.daily.streak })} · ${t('comingTomorrow', { h: m.daily.hours })}</div>` : ''
  const coins = m.reward.coins > 0 ? `<div class="coinwin" aria-label="${t('coinsEarned', { n: m.reward.coins })}">${coin()}<b data-countup="${m.reward.coins}">+${m.reward.coins}</b></div>` : ''
  const primary = m.daily
    ? `<button class="btn primary big" data-action="continue">${icon('play')} ${t('continueLevel', { n: m.daily.journeyLevel })}</button>`
    : m.hasNext
      ? `<button class="btn primary big" data-action="next">${t('next')} ${icon('chevron-right')}</button>`
      : `<button class="btn primary big" data-action="levels">${icon('map')} ${t('levelsBtn')}</button>`
  const double = m.canDouble ? `<button class="btn video" data-action="double">${icon('clapperboard')} ${t('doubleCoins')} (+${m.reward.coins})</button>` : ''
  // The last level already offers Levels as its primary action; the daily result offers the title instead.
  const second = m.daily || !m.hasNext ? `<button class="iconbtn round" data-action="home" aria-label="${t('home')}" title="${t('home')}">${icon('house')}</button>` : `<button class="iconbtn round" data-action="levels" aria-label="${t('levelsBtn')}" title="${t('levelsBtn')}">${icon('map')}</button>`
  return sheet(m.daily ? t('wonDaily') : t('won'), `${stars}${line}${streak}${coins}${bar}
    <div class="actions">${primary}${double}
      <div class="minor"><button class="iconbtn round" data-action="replay" aria-label="${t('replay')}" title="${t('replay')}">${icon('rotate-ccw')}</button>${second}</div>
    </div>`, { close: false, cls: 'result' })
}

export function pauseSheet(progress: Progress): string {
  return sheet(t('pause'), `${settingsRows(progress)}
    <div class="actions">
      <button class="btn primary" data-action="close">${icon('play')} ${t('resume')}</button>
      <div class="split"><button class="btn ghost" data-action="restart">${icon('rotate-ccw')} ${t('restart')}</button><button class="btn ghost" data-action="levels">${icon('layout-grid')} ${t('levelsBtn')}</button></div>
      <button class="btn ghost" data-action="home">${icon('house')} ${t('home')}</button>
    </div>`)
}

export function settingsRows(progress: Progress): string {
  const s = progress.settings
  const seg = (name: string, value: string, current: boolean, label: string) => `<button data-action="set" data-key="${name}" data-value="${value}" aria-pressed="${current}">${label}</button>`
  return `
    <div class="setting"><span>${icon(s.sound ? 'volume-2' : 'volume-x')} ${t('sound')}</span><span class="seg">${seg('sound', 'on', s.sound, t('on'))}${seg('sound', 'off', !s.sound, t('off'))}</span></div>
    <div class="setting"><span>${icon('vibrate')} ${t('vibration')}</span><span class="seg">${seg('vibration', 'on', s.vibration, t('on'))}${seg('vibration', 'off', !s.vibration, t('off'))}</span></div>
    <div class="setting"><span>${icon('languages')} ${t('language')}</span><span class="seg">${seg('lang', 'auto', s.lang === null, t('langAuto'))}${seg('lang', 'en', s.lang === 'en', 'EN')}${seg('lang', 'cs', s.lang === 'cs', 'CS')}</span></div>`
}

export function settingsSheet(progress: Progress): string {
  return sheet(t('settings'), `${settingsRows(progress)}<div class="actions"><button class="btn primary" data-action="close">${t('close')}</button></div>`)
}

export function outOfMovesSheet(limit: number): string {
  return sheet(t('outOfMoves'), `<p>${t('outOfMovesBody', { n: limit })}</p>
    <div class="actions"><button class="btn primary" data-action="undo">${icon('undo-2')} ${t('undo')}</button><button class="btn ghost" data-action="restart">${icon('rotate-ccw')} ${t('restart')}</button></div>`)
}

export function confirmSheet(name: string, price: number, action: 'buy' | 'buy-theme', id: string): string {
  return sheet(t('buyBtn'), `<p>${t('confirmBuy', { name, n: price })}</p>
    <div class="actions"><button class="btn primary" data-action="${action}" data-id="${id}" data-ok="1">${coin()} ${t('buyBtn')}</button><button class="btn ghost" data-action="close">${t('cancel')}</button></div>`)
}

export function hintSheet(coins: number, adsEnabled: boolean): string {
  const enough = coins >= HINT_PRICE
  return sheet(t('hint'), `<p>${t('hintPrice')}</p>${enough ? '' : `<p>${t('noCoins')}</p>`}
    <div class="actions">
      <button class="btn primary" data-action="hint-coins" ${enough ? '' : 'disabled'}>${coin()} ${t('useCoins', { n: HINT_PRICE })}</button>
      ${adsEnabled ? `<button class="btn video" data-action="hint-video">${icon('clapperboard')} ${t('watchHint')}</button>` : ''}
    </div>`)
}

/** Docks levels sit in the campaign with a small marker: one dot per exit colour. */
const dockMark = (level: Level) =>
  level.mode === 'docks' ? `<span class="dockmark" aria-hidden="true">${(level.lanes ?? []).map((_, c) => `<i class="c${c}"></i>`).join('')}</span>` : ''

/** Horizontal place of the n-th node on the winding path, in % of the path width. */
const wind = (n: number) => 50 + Math.sin(n * 0.75) * 30
const NODE_STEP = 5.5

/** Level map: each chapter is a ribbon and a winding path of round level nodes with their stars. */
export function levelsScreen(progress: Progress, levels: readonly Level[], currentId: string): string {
  const chapters = chaptersOf(levels)
  const sealList = seals(progress, levels)
  const body = chapters.map((group, ci) => {
    const seal = sealList[ci]
    const first = levels.indexOf(group[0])
    const points = group.map((_, k) => `${wind(first + k).toFixed(1)},${(k * NODE_STEP + NODE_STEP / 2).toFixed(1)}`).join(' ')
    const nodes = group.map((level, k) => {
      const index = first + k
      const open = isUnlocked(progress, levels, index)
      const n = index + 1
      const s = progress.stars[level.id] ?? 0
      const dock = level.mode === 'docks'
      const name = `${t('levelN', { n })}${dock ? ` · ${t('docksLevel')}` : ''}`
      const pos = `style="--nx:${wind(index).toFixed(1)}%;--ny:${(k * NODE_STEP + NODE_STEP / 2).toFixed(1)}rem"`
      const cls = `lvlbtn${dock ? ' dock' : ''}${s ? ' done' : ''}${level.id === currentId ? ' current' : ''}`
      return open
        ? `<button class="${cls}" ${pos} data-action="open" data-id="${level.id}" aria-label="${name}${s ? ` · ${s}/3 ★` : ''}">${dockMark(level)}<span class="n">${n}</span>${s ? starRow(s) : ''}</button>`
        : `<button class="lvlbtn locked${dock ? ' dock' : ''}" ${pos} disabled aria-label="${name} · ${t('locked')}">${dockMark(level)}${icon('lock', 'sm')}</button>`
    })
    return `<section class="chapter"><h3 class="ribbon"><small>${t('chapterN', { n: ci + 1 })}</small><span>${t(`chapter.${ci + 1}`)}</span><span class="seal ${seal.perfect ? 'perfect' : seal.cleared ? 'cleared' : ''}">${icon(seal.cleared ? 'check' : 'lock')}</span></h3>
      <div class="trail" style="height:${(group.length * NODE_STEP).toFixed(1)}rem"><svg class="trailpath" viewBox="0 0 100 ${(group.length * NODE_STEP).toFixed(1)}" preserveAspectRatio="none" aria-hidden="true"><polyline points="${points}" vector-effect="non-scaling-stroke" /></svg>${nodes.join('')}</div></section>`
  })
  return `
  <main class="screen listscreen mapscreen">
    ${scene()}
    <header class="topbar">
      <button class="iconbtn" data-action="home" aria-label="${t('back')}">${icon('chevron-left')}</button>
      <div class="lvl"><span class="lvlname">${t('levels')}</span></div>
      ${coinsPill(progress.coins)}
    </header>
    <div class="chapters">${body.join('')}</div>
  </main>`
}

export function collectionScreen(progress: Progress, levels: readonly Level[]): string {
  const finishes = FINISHES.map((f) => {
    const owned = progress.owned.includes(f.id)
    const on = progress.finish === f.id
    const action = on
      ? `<button class="btn" disabled>${icon('check', 'sm')} ${t('equipped')}</button>`
      : owned
        ? `<button class="btn" data-action="equip" data-id="${f.id}">${t('equip')}</button>`
        : `<button class="btn" data-action="buy" data-id="${f.id}" ${progress.coins >= f.price ? '' : 'disabled'}>${coin(true)} ${f.price}</button>`
    return `<div class="finish${on ? ' on' : ''}"><div class="board finish-${f.id}" style="--cell:4rem"><div class="tile swatch" style="position:relative;transform:none"><div class="face"></div></div></div><b>${t(`finish.${f.id}`)}</b>${action}</div>`
  })
  const themes = THEMES.map((th) => {
    const owned = progress.themes.includes(th.id)
    const on = progress.theme === th.id
    const action = on
      ? `<button class="btn" disabled>${icon('check', 'sm')} ${t('equipped')}</button>`
      : owned
        ? `<button class="btn" data-action="theme" data-id="${th.id}">${t('equip')}</button>`
        : `<button class="btn" data-action="buy-theme" data-id="${th.id}" ${progress.coins >= th.price ? '' : 'disabled'}>${coin(true)} ${th.price}</button>`
    return `<div class="finish theme-card${on ? ' on' : ''}"><div class="theme-swatch" data-theme="${th.id}"><div class="board"><i class="sw-tile"></i><i class="sw-gap"></i><i class="sw-tile c0"></i></div></div><b>${t(`theme.${th.id}`)}</b>${action}</div>`
  })
  const sealCards = seals(progress, levels).map(
    (s) => `<div class="sealcard"><span class="seal ${s.perfect ? 'perfect' : s.cleared ? 'cleared' : ''}">${icon(s.cleared ? 'check' : 'lock')}</span>${t(`chapter.${s.chapter}`)}</div>`,
  )
  return `
  <main class="screen listscreen">
    ${scene()}
    <header class="topbar">
      <button class="iconbtn" data-action="home" aria-label="${t('back')}">${icon('chevron-left')}</button>
      <div class="lvl"><span class="lvlname">${t('collection')}</span></div>
      ${coinsPill(progress.coins)}
    </header>
    <div class="chapters">
      <section><h3 class="section-title">${t('themes')}</h3><div class="finishes themes">${themes.join('')}</div></section>
      <section><h3 class="section-title">${t('finishes')}</h3><div class="finishes">${finishes.join('')}</div></section>
      <section><h3 class="section-title">${t('seals')}</h3><div class="seals">${sealCards.join('')}</div></section>
    </div>
  </main>`
}

export const toast = (text: string) => `<div class="toast" role="status">${text}</div>`


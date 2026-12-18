// Screen and sheet markup. Buttons carry data-action; the app controller handles them.
import { chaptersOf } from '../content/index.ts'
import { FINISHES, HINT_PRICE, THEMES, isUnlocked, nextFinish, seals, totalStars, type FinishId, type Progress, type Reward } from '../game/logic/progress.ts'
import type { Level } from '../game/logic/rules.ts'
import { t } from '../i18n/index.ts'
import { icon } from './icons.ts'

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
}

export function titleScreen(m: TitleModel): string {
  return `
  <main class="screen title-screen">
    <header class="topbar">
      ${coinsPill(m.progress.coins)}
      <span class="grow"></span>
      <button class="iconbtn" data-action="collection" aria-label="${t('collection')}">${icon('gem')}</button>
      <button class="iconbtn" data-action="settings" aria-label="${t('settings')}">${icon('settings')}</button>
    </header>
    <section class="hero">
      <h1 class="logo">Lock<em>stone</em></h1>
      <p class="tagline">${t('tagline')}</p>
    </section>
    <section class="stage" data-demo></section>
    <nav class="menu">
      <button class="btn primary" data-action="continue">${icon('play')}<span class="label"><span>${m.next.label}</span><span class="sub">${m.next.sub}</span></span></button>
      <div class="row">
        <button class="tilebtn${m.dailyOpen ? '' : ' locked'}" data-action="daily">${icon('calendar')}<span>${t('daily')}</span><small>${m.dailyOpen ? `${icon(m.dailySolved ? 'check' : 'flame', 'sm')} ${m.dailyLabel}` : `${icon('lock', 'sm')} ${t('unlockAt', { n: 5 })}`}</small></button>
        <button class="tilebtn" data-action="levels">${icon('layout-grid')}<span>${t('levels')}</span><small>${totalStars(m.progress)} ★</small></button>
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
    <header class="topbar">
      <button class="iconbtn" data-action="pause" aria-label="${t('pause')}">${icon('pause')}</button>
      <div class="lvl"><span class="kicker" data-kicker>${m.kicker}</span><span class="lvlname" data-name>${m.name}</span></div>
      ${coinsPill(m.coins)}
    </header>
    <section class="hud">
      <div class="stat"><span class="k" data-moves-label>${t('moves')}</span><span class="movesline"><b data-moves>0</b><small class="wasted" data-wasted hidden></small></span></div>
      <div class="goal"><span data-goal-stars>${starRow(3)}</span><span class="k" data-goal></span></div>
      <div class="stat"><span class="k" data-progress-label>${t('cargo')}</span><b data-progress>0/0</b></div>
    </section>
    <div data-banner></div>
    <section class="stage" data-stage></section>
    <footer class="controls">
      <button class="ctl" data-action="undo">${icon('undo-2')}<span>${t('undo')}</span></button>
      <button class="ctl" data-action="restart">${icon('rotate-ccw')}<span>${t('restart')}</span></button>
      <button class="ctl hint" data-action="hint">${icon('lightbulb')}<span data-hint-label>${m.hintLabel}</span><span class="price" data-hint-price>${coin(true)}${HINT_PRICE}</span></button>
    </footer>
    <p class="keys">${t('keys')}</p>
  </main>`
}

export function sheet(title: string, body: string, opts: { close?: boolean; cls?: string } = {}): string {
  return `
  <div class="layer" data-layer>
    <section class="sheet ${opts.cls ?? ''}" role="dialog" aria-modal="true" aria-label="${title}">
      ${opts.close === false ? '' : `<button class="iconbtn close" data-action="close" aria-label="${t('close')}">${icon('x')}</button>`}
      <h2>${title}</h2>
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
  const stars = `<div class="bigstars" aria-label="${m.reward.stars}/3">${[1, 2, 3].map((k) => `<i class="star${k <= m.reward.stars ? ' on' : ''}" style="--delay:${200 + k * 160}ms"></i>`).join('')}${m.reward.stars === 3 ? burst : ''}</div>`
  const badge = m.reward.perfect && !m.daily ? ` <span class="badge">${t('perfect')}</span>` : m.reward.best && !m.reward.firstClear ? ` <span class="badge">${t('newBest')}</span>` : ''
  const line = `<div class="result-line">${t('movesOf', { moves: m.moves, opt: m.par })}${badge}</div>`
  const streak = m.daily ? `<div class="result-line">${icon('flame')} ${t('streakDays', { n: m.daily.streak })} · ${t('comingTomorrow', { h: m.daily.hours })}</div>` : ''
  const coins = m.reward.coins > 0 ? `<div class="result-line">${coin()} ${t('coinsEarned', { n: m.reward.coins })}</div>` : ''
  const primary = m.daily
    ? `<button class="btn primary" data-action="continue">${icon('play')} ${t('continueLevel', { n: m.daily.journeyLevel })}</button>`
    : m.hasNext
      ? `<button class="btn primary" data-action="next">${t('next')} ${icon('chevron-right')}</button>`
      : `<button class="btn primary" data-action="levels">${t('levelsBtn')}</button>`
  const double = m.canDouble ? `<button class="btn video" data-action="double">${icon('clapperboard')} ${t('doubleCoins')} (+${m.reward.coins})</button>` : ''
  return sheet(m.daily ? t('wonDaily') : t('won'), `${stars}${line}${streak}${coins}${bar}
    <div class="actions">${primary}${double}
      <div class="split"><button class="btn ghost" data-action="replay">${icon('rotate-ccw')} ${t('replay')}</button>${
        // The last level already offers Levels as its primary action; the daily result offers the title instead.
        m.daily || !m.hasNext ? `<button class="btn ghost" data-action="home">${icon('house')} ${t('home')}</button>` : `<button class="btn ghost" data-action="levels">${icon('layout-grid')} ${t('levelsBtn')}</button>`
      }</div>
    </div>`, { close: false })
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

export function levelsScreen(progress: Progress, levels: readonly Level[], currentId: string): string {
  const chapters = chaptersOf(levels)
  const sealList = seals(progress, levels)
  const body = chapters.map((group, ci) => {
    const seal = sealList[ci]
    const buttons = group.map((level) => {
      const index = levels.indexOf(level)
      const open = isUnlocked(progress, levels, index)
      const n = index + 1
      const s = progress.stars[level.id] ?? 0
      const dock = level.mode === 'docks'
      const name = `${t('levelN', { n })}${dock ? ` · ${t('docksLevel')}` : ''}`
      return open
        ? `<button class="lvlbtn${dock ? ' dock' : ''}${level.id === currentId ? ' current' : ''}" data-action="open" data-id="${level.id}" aria-label="${name}">${dockMark(level)}${n}${s ? starRow(s) : ''}</button>`
        : `<button class="lvlbtn locked${dock ? ' dock' : ''}" disabled aria-label="${t('locked')}">${dockMark(level)}${icon('lock', 'sm')}</button>`
    })
    return `<section class="chapter"><h3><small>${t('chapterN', { n: ci + 1 })}</small> ${t(`chapter.${ci + 1}`)}<span class="seal ${seal.perfect ? 'perfect' : seal.cleared ? 'cleared' : ''}">${icon(seal.cleared ? 'check' : 'lock')}</span></h3><div class="levelgrid">${buttons.join('')}</div></section>`
  })
  return `
  <main class="screen listscreen">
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


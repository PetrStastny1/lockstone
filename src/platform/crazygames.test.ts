import assert from 'node:assert/strict'
import { test } from 'node:test'
import { crazyGamesPlatform } from './crazygames.ts'

type Callbacks = { adStarted: () => void; adFinished: () => void; adError: (e: unknown) => void }

function fakeSdk(outcome: 'finish' | 'error') {
  const calls: string[] = []
  const sdk = {
    environment: 'crazygames',
    init: async () => {},
    game: {
      gameplayStart: () => calls.push('start'),
      gameplayStop: () => calls.push('stop'),
      loadingStart: () => {},
      loadingStop: () => calls.push('loadingStop'),
      happytime: () => calls.push('happy'),
      settings: { muteAudio: false },
      addSettingsChangeListener: () => {},
    },
    ad: {
      requestAd: (type: string, cb: Callbacks) => {
        calls.push(`ad:${type}`)
        cb.adStarted()
        if (outcome === 'finish') cb.adFinished()
        else cb.adError({ code: 'unfilled' })
      },
    },
    user: { systemInfo: { locale: 'cs-CZ', device: { type: 'mobile' } } },
  }
  ;(globalThis as unknown as { window: unknown }).window = { CrazyGames: { SDK: sdk } }
  return calls
}

const hooks = () => {
  const log: string[] = []
  return { log, hooks: { started: () => log.push('mute'), ended: () => log.push('unmute') } }
}

test('Basic Launch never calls the ad module', async () => {
  const calls = fakeSdk('finish')
  const p = crazyGamesPlatform(false, async () => {})
  await p.init()
  assert.equal(p.adsEnabled, false)
  assert.equal(await p.rewarded(hooks().hooks), false)
  await p.midgame(hooks().hooks)
  assert.ok(!calls.some((c) => c.startsWith('ad:')))
  assert.equal(p.locale(), 'cs-CZ')
  assert.equal(p.device(), 'mobile')
})

test('Full Launch rewards only a finished video and mutes around it', async () => {
  fakeSdk('finish')
  const ok = crazyGamesPlatform(true, async () => {})
  await ok.init()
  const h = hooks()
  assert.equal(await ok.rewarded(h.hooks), true)
  assert.deepEqual(h.log, ['mute', 'unmute'])
  fakeSdk('error')
  const failing = crazyGamesPlatform(true, async () => {})
  await failing.init()
  assert.equal(await failing.rewarded(hooks().hooks), false)
})

test('midgame waits three minutes after start and between ads; gameplay events never repeat', async () => {
  const calls = fakeSdk('finish')
  let now = 0
  const p = crazyGamesPlatform(true, async () => {}, () => now)
  await p.init()
  await p.midgame(hooks().hooks)
  now = 3 * 60_000 + 1
  await p.midgame(hooks().hooks)
  await p.midgame(hooks().hooks)
  assert.equal(calls.filter((c) => c === 'ad:midgame').length, 1)
  p.gameplayStart()
  p.gameplayStart()
  p.gameplayStop()
  p.gameplayStop()
  assert.deepEqual(calls.filter((c) => c === 'start' || c === 'stop'), ['start', 'stop'])
})

test('an SDK script or init that never settles falls back to the local game after the time limit', async () => {
  const calls = fakeSdk('finish')
  const hanging = crazyGamesPlatform(true, () => new Promise<void>(() => {}), Date.now, 20)
  await hanging.init()
  assert.equal(hanging.locale(), null)
  assert.equal(await hanging.rewarded(hooks().hooks), false)
  hanging.gameplayStart()

  const sdk = (globalThis as unknown as { window: { CrazyGames: { SDK: { init: () => Promise<void> } } } }).window.CrazyGames.SDK
  let finishInit = () => {}
  sdk.init = () => new Promise<void>((resolve) => (finishInit = resolve))
  const slowInit = crazyGamesPlatform(true, async () => {}, Date.now, 20)
  await slowInit.init()
  // The SDK finishing later does not switch the game over half-way.
  finishInit()
  await new Promise((r) => setTimeout(r, 0))
  assert.equal(slowInit.locale(), null)
  slowInit.gameplayStart()
  assert.deepEqual(calls, [])
})

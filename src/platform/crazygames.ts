import type { AdHooks, Platform } from './types.ts'

const SDK_URL = 'https://sdk.crazygames.com/crazygames-sdk-v3.js'
const MIDGAME_GAP_MS = 3 * 60_000
/** A script or init that never settles must not keep the game on a blank page: after this the game runs locally. */
const SDK_TIME_LIMIT_MS = 5_000
/**
 * An ad that never reports adFinished/adError must not keep the game muted and locked. Without adStarted the
 * request is given up after AD_START_LIMIT_MS, a started ad after AD_PLAY_LIMIT_MS. Either way the result is
 * "not watched": no reward, the sound comes back, and every later callback of that ad is ignored.
 */
export const AD_START_LIMIT_MS = 15_000
export const AD_PLAY_LIMIT_MS = 120_000

interface AdCallbacks {
  adStarted: () => void
  adFinished: () => void
  adError: (error: unknown) => void
}

interface CrazySdk {
  init(): Promise<void>
  environment: 'uninitialized' | 'local' | 'crazygames' | 'disabled'
  game: {
    gameplayStart(): void
    gameplayStop(): void
    loadingStart(): void
    loadingStop(): void
    happytime(): void
    settings: { muteAudio?: boolean }
    addSettingsChangeListener(listener: (settings: { muteAudio?: boolean }) => void): void
  }
  ad: { requestAd(type: 'midgame' | 'rewarded', callbacks: AdCallbacks): void }
  user: { systemInfo?: { locale?: string; countryCode?: string; device?: { type?: string } } }
}

declare global {
  interface Window {
    CrazyGames?: { SDK: CrazySdk }
  }
}

function loadScript(): Promise<void> {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = SDK_URL
    script.onload = () => resolve()
    script.onerror = () => reject(new Error('CrazyGames SDK failed to load'))
    document.head.append(script)
  })
}

/**
 * CrazyGames SDK v3. Basic Launch has no ads, so `fullLaunch` false keeps the ad calls out entirely.
 * gameplayStart/Stop never repeat the same call twice in a row.
 */
export function crazyGamesPlatform(
  fullLaunch: boolean,
  load: () => Promise<void> = loadScript,
  now: () => number = Date.now,
  timeLimitMs = SDK_TIME_LIMIT_MS,
): Platform {
  let sdk: CrazySdk | null = null
  let playing = false
  let lastMidgame = 0
  const muteListeners: ((muted: boolean) => void)[] = []

  const usable = () => sdk !== null && (sdk.environment === 'crazygames' || sdk.environment === 'local')

  const request = (type: 'midgame' | 'rewarded', hooks: AdHooks) =>
    new Promise<boolean>((resolve) => {
      if (!usable() || !sdk) {
        resolve(false)
        return
      }
      let begun = false
      let settled = false
      let limit: ReturnType<typeof setTimeout> | undefined
      const finish = (watched: boolean) => {
        if (settled) return
        settled = true
        clearTimeout(limit)
        if (begun) hooks.ended()
        resolve(watched)
      }
      limit = setTimeout(() => finish(false), AD_START_LIMIT_MS)
      try {
        sdk.ad.requestAd(type, {
          adStarted: () => {
            // Too late: the game already took its sound and controls back.
            if (settled || begun) return
            begun = true
            clearTimeout(limit)
            limit = setTimeout(() => finish(false), AD_PLAY_LIMIT_MS)
            hooks.started()
          },
          adFinished: () => finish(true),
          adError: () => finish(false),
        })
      } catch {
        // A throwing SDK must not leave the ad open.
        finish(false)
      }
    })

  return {
    name: 'crazygames',
    adsEnabled: fullLaunch,
    async init() {
      lastMidgame = now()
      const ready = async () => {
        await load()
        const loaded = window.CrazyGames?.SDK ?? null
        await loaded?.init()
        return loaded
      }
      let timer: ReturnType<typeof setTimeout> | undefined
      const timeout = new Promise<null>((resolve) => {
        timer = setTimeout(() => resolve(null), timeLimitMs)
      })
      // Blocked, offline or hanging: the game runs exactly like the local build (a late SDK is ignored).
      sdk = await Promise.race([ready().catch(() => null), timeout])
      clearTimeout(timer)
      sdk?.game.addSettingsChangeListener((settings) => {
        for (const listener of muteListeners) listener(settings.muteAudio === true)
      })
    },
    locale: () => (usable() ? (sdk?.user.systemInfo?.locale ?? null) : null),
    device: () => {
      const type = usable() ? sdk?.user.systemInfo?.device?.type : undefined
      return type === 'desktop' || type === 'tablet' || type === 'mobile' ? type : null
    },
    forcedMute: () => (usable() ? sdk?.game.settings.muteAudio === true : false),
    onForcedMuteChange: (listener) => {
      muteListeners.push(listener)
    },
    loadingStart: () => {
      if (usable()) sdk?.game.loadingStart()
    },
    loadingStop: () => {
      if (usable()) sdk?.game.loadingStop()
    },
    gameplayStart: () => {
      if (playing || !usable()) return
      playing = true
      sdk?.game.gameplayStart()
    },
    gameplayStop: () => {
      if (!playing || !usable()) return
      playing = false
      sdk?.game.gameplayStop()
    },
    happytime: () => {
      if (usable()) sdk?.game.happytime()
    },
    async midgame(hooks) {
      // CrazyGames caps midgames itself; the gap also keeps the first minutes ad-free.
      if (!fullLaunch || now() - lastMidgame < MIDGAME_GAP_MS) return
      lastMidgame = now()
      await request('midgame', hooks)
    },
    rewarded: (hooks) => (fullLaunch ? request('rewarded', hooks) : Promise.resolve(false)),
  }
}

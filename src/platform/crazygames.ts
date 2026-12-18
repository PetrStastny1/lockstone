import type { AdHooks, Platform } from './types.ts'

const SDK_URL = 'https://sdk.crazygames.com/crazygames-sdk-v3.js'
const MIDGAME_GAP_MS = 3 * 60_000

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
export function crazyGamesPlatform(fullLaunch: boolean, load: () => Promise<void> = loadScript, now: () => number = Date.now): Platform {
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
      sdk.ad.requestAd(type, {
        adStarted: () => {
          begun = true
          hooks.started()
        },
        adFinished: () => {
          if (begun) hooks.ended()
          resolve(true)
        },
        adError: () => {
          if (begun) hooks.ended()
          resolve(false)
        },
      })
    })

  return {
    name: 'crazygames',
    adsEnabled: fullLaunch,
    async init() {
      try {
        lastMidgame = now()
        await load()
        sdk = window.CrazyGames?.SDK ?? null
        await sdk?.init()
        sdk?.game.addSettingsChangeListener((settings) => {
          for (const listener of muteListeners) listener(settings.muteAudio === true)
        })
      } catch {
        // Blocked or offline: the game runs exactly like the local build.
        sdk = null
      }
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

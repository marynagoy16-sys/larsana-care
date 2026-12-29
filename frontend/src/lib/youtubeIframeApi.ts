export interface YTPlayerInstance {
  destroy: () => void
  getCurrentTime: () => number
  getDuration: () => number
  getPlayerState: () => number
  seekTo: (seconds: number, allowSeekAhead?: boolean) => void
  pauseVideo: () => void
  playVideo: () => void
}

export interface YTPlayerEvent {
  target: YTPlayerInstance
}

export interface YTOnStateChangeEvent {
  target: YTPlayerInstance
  data: number
}

export interface YTOnErrorEvent {
  target: YTPlayerInstance
  data: number
}

export interface YTPlayerOptions {
  host?: string
  width?: string | number
  height?: string | number
  videoId: string
  playerVars?: Record<string, string | number>
  events?: {
    onReady?: (event: YTPlayerEvent) => void
    onStateChange?: (event: YTOnStateChangeEvent) => void
    onError?: (event: YTOnErrorEvent) => void
  }
}

export interface YTNamespace {
  Player: new (element: HTMLElement | string, options: YTPlayerOptions) => YTPlayerInstance
  PlayerState: {
    UNSTARTED: -1
    ENDED: 0
    PLAYING: 1
    PAUSED: 2
    BUFFERING: 3
    CUED: 5
  }
}

declare global {
  interface Window {
    YT?: YTNamespace
    onYouTubeIframeAPIReady?: () => void
  }
}

const YOUTUBE_API_SRC = 'https://www.youtube.com/iframe_api'
const LOAD_TIMEOUT_MS = 15_000

let pendingLoad: Promise<YTNamespace> | null = null

export function loadYouTubeIframeApi(): Promise<YTNamespace> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.reject(new Error('YouTube IFrame API requer ambiente de navegador.'))
  }

  if (window.YT?.Player) {
    return Promise.resolve(window.YT)
  }

  if (pendingLoad) {
    return pendingLoad
  }

  pendingLoad = new Promise<YTNamespace>((resolve, reject) => {
    let settled = false

    const finish = (err?: Error) => {
      if (settled) return
      settled = true
      window.clearTimeout(timeoutId)
      if (err) {
        pendingLoad = null
        reject(err)
      } else if (window.YT?.Player) {
        resolve(window.YT)
      } else {
        pendingLoad = null
        reject(new Error('YouTube IFrame API não inicializou corretamente.'))
      }
    }

    const timeoutId = window.setTimeout(() => {
      finish(new Error('Tempo esgotado ao carregar o player do YouTube.'))
    }, LOAD_TIMEOUT_MS)

    const previousReady = window.onYouTubeIframeAPIReady
    window.onYouTubeIframeAPIReady = () => {
      previousReady?.()
      finish()
    }

    const existingScript = document.querySelector<HTMLScriptElement>(`script[src="${YOUTUBE_API_SRC}"]`)
    if (existingScript) {
      if (window.YT?.Player) {
        finish()
      } else {
        existingScript.addEventListener(
          'error',
          () => finish(new Error('Não foi possível carregar o script do YouTube.')),
          { once: true },
        )
      }
      return
    }

    const script = document.createElement('script')
    script.src = YOUTUBE_API_SRC
    script.async = true
    script.onerror = () => finish(new Error('Não foi possível carregar o script do YouTube.'))
    document.head.appendChild(script)
  })

  return pendingLoad
}

export function getYouTubeErrorMessage(errorCode: number): string {
  switch (errorCode) {
    case 2:
      return 'O identificador deste vídeo do YouTube é inválido.'
    case 5:
      return 'O navegador não conseguiu reproduzir este vídeo no player HTML5.'
    case 100:
      return 'Este vídeo foi removido ou está marcado como privado no YouTube.'
    case 101:
    case 150:
      return 'A incorporação deste vídeo está desativada no YouTube Studio. Habilite "Permitir incorporação" e salve como Não listado.'
    default:
      return 'Este vídeo está indisponível no momento. Verifique se ele está configurado como Não listado com incorporação permitida.'
  }
}

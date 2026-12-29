export type VideoProvider = 'storage' | 'youtube'

export const YOUTUBE_VIDEO_ID_REGEX = /^[A-Za-z0-9_-]{11}$/

const YOUTUBE_ALLOWED_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com',
  'youtu.be',
  'www.youtu.be',
])

const ACADEMY_STORAGE_URL_REGEX =
  /^https?:\/\/[^/]+\/storage\/v1\/object\/(?:public|sign)\/academy-content\/([^?#]+)(?:[?#].*)?$/i

export function isValidYouTubeVideoId(value: string | null | undefined): value is string {
  return typeof value === 'string' && YOUTUBE_VIDEO_ID_REGEX.test(value.trim())
}

/**
 * Extracts a canonical 11-character YouTube video ID from any supported link format
 * (watch?v=, youtu.be/, shorts/, embed/, live/, v/) or from a bare 11-char ID.
 */
export function extractYouTubeVideoId(input: string | null | undefined): string | null {
  if (!input) return null
  const trimmed = input.trim()
  if (!trimmed) return null

  if (YOUTUBE_VIDEO_ID_REGEX.test(trimmed)) {
    return trimmed
  }

  let candidate = trimmed
  if (!/^https?:\/\//i.test(candidate)) {
    if (/^(?:www\.|m\.|music\.)?(?:youtube(?:-nocookie)?\.com|youtu\.be)\//i.test(candidate)) {
      candidate = `https://${candidate}`
    } else {
      return null
    }
  }

  let parsed: URL
  try {
    parsed = new URL(candidate)
  } catch {
    return null
  }

  const host = parsed.hostname.toLowerCase()
  if (!YOUTUBE_ALLOWED_HOSTS.has(host)) {
    return null
  }

  const pathSegments = parsed.pathname.split('/').filter(Boolean)

  if (host === 'youtu.be' || host === 'www.youtu.be') {
    const id = pathSegments[0]
    return isValidYouTubeVideoId(id) ? id : null
  }

  // Standard watch URL: /watch?v=VIDEO_ID
  const vParam = parsed.searchParams.get('v')
  if (vParam && isValidYouTubeVideoId(vParam)) {
    return vParam
  }

  // Path-based formats: /embed/ID, /shorts/ID, /live/ID, /v/ID
  const [prefix, id] = pathSegments
  if (
    prefix &&
    ['embed', 'shorts', 'live', 'v'].includes(prefix.toLowerCase()) &&
    isValidYouTubeVideoId(id)
  ) {
    return id
  }

  return null
}

export function buildYouTubeWatchUrl(videoId: string): string {
  return `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`
}

export interface YouTubeEmbedUrlOptions {
  startSeconds?: number
  origin?: string
  enableJsApi?: boolean
}

export function buildYouTubeEmbedUrl(videoId: string, options: YouTubeEmbedUrlOptions = {}): string {
  const params = new URLSearchParams({
    rel: '0',
    playsinline: '1',
  })

  if (options.enableJsApi !== false) {
    params.set('enablejsapi', '1')
  }

  if (options.origin && /^https?:\/\//i.test(options.origin)) {
    params.set('origin', options.origin)
  }

  const start = Math.floor(options.startSeconds ?? 0)
  if (Number.isFinite(start) && start > 0) {
    params.set('start', String(start))
  }

  return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?${params.toString()}`
}

export function buildYouTubeThumbnailUrl(
  videoId: string,
  quality: 'hqdefault' | 'mqdefault' | 'maxresdefault' = 'hqdefault',
): string {
  return `https://i.ytimg.com/vi/${encodeURIComponent(videoId)}/${quality}.jpg`
}

export function computeVideoProgressPercent(currentSeconds: number, durationSeconds: number): number {
  if (!Number.isFinite(currentSeconds) || !Number.isFinite(durationSeconds) || durationSeconds <= 0) {
    return 0
  }
  if (currentSeconds <= 0) return 0
  const raw = Math.round((currentSeconds / durationSeconds) * 100)
  return Math.max(0, Math.min(100, raw))
}

/**
 * Computes a safe resume position in seconds.
 * Avoids seeking right to the end of an already-finished video.
 */
export function resolveResumePositionSeconds(
  lastPositionSeconds: number | null | undefined,
  durationSeconds?: number | null,
): number {
  const pos = Math.floor(lastPositionSeconds ?? 0)
  if (!Number.isFinite(pos) || pos < 5) return 0
  if (durationSeconds && Number.isFinite(durationSeconds) && durationSeconds > 10 && pos >= durationSeconds - 5) {
    return 0
  }
  return pos
}

/**
 * Strips full Supabase Storage public/signed URLs for the academy-content bucket
 * down to the relative object path expected by createSignedUrl().
 */
export function normalizeAcademyStoragePath(rawPath: string | null | undefined): string | null {
  if (!rawPath) return null
  const trimmed = rawPath.trim()
  if (!trimmed) return null

  const match = trimmed.match(ACADEMY_STORAGE_URL_REGEX)
  if (match?.[1]) {
    try {
      return decodeURIComponent(match[1]).replace(/^\/+/, '')
    } catch {
      return match[1].replace(/^\/+/, '')
    }
  }

  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed
  }

  return trimmed.replace(/^\/+/, '')
}

export function isExternalHttpUrl(value: string | null | undefined): boolean {
  if (!value) return false
  return /^https?:\/\//i.test(value.trim())
}

export function formatDurationMinutesSeconds(seconds: number | null | undefined): string {
  if (!seconds || !Number.isFinite(seconds) || seconds <= 0) return '0:00'
  const total = Math.round(seconds)
  const mins = Math.floor(total / 60)
  const secs = total % 60
  return `${mins}:${String(secs).padStart(2, '0')}`
}

import { describe, expect, it } from 'vitest'
import {
  buildYouTubeEmbedUrl,
  buildYouTubeThumbnailUrl,
  buildYouTubeWatchUrl,
  computeVideoProgressPercent,
  extractYouTubeVideoId,
  formatDurationMinutesSeconds,
  isValidYouTubeVideoId,
  normalizeAcademyStoragePath,
  resolveResumePositionSeconds,
} from '@/lib/youtube'

describe('extractYouTubeVideoId', () => {
  const ID = 'dQw4w9WgXcQ'

  it.each([
    ['bare 11-char ID', ID],
    ['bare ID with whitespace', `  ${ID}  `],
    ['standard watch URL', `https://www.youtube.com/watch?v=${ID}`],
    ['watch URL with extra params', `https://www.youtube.com/watch?list=PL123&v=${ID}&t=42s`],
    ['mobile watch URL', `https://m.youtube.com/watch?v=${ID}`],
    ['music watch URL', `https://music.youtube.com/watch?v=${ID}`],
    ['short youtu.be URL', `https://youtu.be/${ID}`],
    ['short youtu.be with si param', `https://youtu.be/${ID}?si=abc123&t=15`],
    ['shorts URL', `https://www.youtube.com/shorts/${ID}`],
    ['shorts URL with query', `https://youtube.com/shorts/${ID}?feature=share`],
    ['embed URL', `https://www.youtube.com/embed/${ID}?rel=0`],
    ['nocookie embed URL', `https://www.youtube-nocookie.com/embed/${ID}`],
    ['live URL', `https://www.youtube.com/live/${ID}?si=xyz`],
    ['legacy /v/ URL', `https://www.youtube.com/v/${ID}`],
    ['URL without protocol (youtu.be)', `youtu.be/${ID}`],
    ['URL without protocol (www.youtube.com)', `www.youtube.com/watch?v=${ID}`],
    ['ID with hyphen and underscore', 'https://youtu.be/Ab_12-Cd_34'],
  ])('extracts ID from %s', (_label, input) => {
    const expected = input.includes('Ab_12-Cd_34') ? 'Ab_12-Cd_34' : ID
    expect(extractYouTubeVideoId(input)).toBe(expected)
  })

  it.each([
    ['null', null],
    ['undefined', undefined],
    ['empty string', ''],
    ['blank spaces', '   '],
    ['too short ID', 'abc123'],
    ['too long ID', 'dQw4w9WgXcQ123'],
    ['non-YouTube domain with v param', 'https://vimeo.com/watch?v=dQw4w9WgXcQ'],
    ['spoofed YouTube domain', 'https://notyoutube.com/watch?v=dQw4w9WgXcQ'],
    ['YouTube homepage without video', 'https://www.youtube.com/'],
    ['YouTube channel URL', 'https://www.youtube.com/@larsanacare'],
    ['YouTube watch with invalid ID chars', 'https://www.youtube.com/watch?v=dQw4w9W$XcQ'],
  ])('returns null for %s', (_label, input) => {
    expect(extractYouTubeVideoId(input)).toBeNull()
  })
})

describe('YouTube URL builders and validators', () => {
  it('validates 11-char IDs', () => {
    expect(isValidYouTubeVideoId('dQw4w9WgXcQ')).toBe(true)
    expect(isValidYouTubeVideoId('short')).toBe(false)
    expect(isValidYouTubeVideoId(null)).toBe(false)
  })

  it('builds canonical watch and thumbnail URLs', () => {
    expect(buildYouTubeWatchUrl('dQw4w9WgXcQ')).toBe('https://www.youtube.com/watch?v=dQw4w9WgXcQ')
    expect(buildYouTubeThumbnailUrl('dQw4w9WgXcQ')).toBe('https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg')
    expect(buildYouTubeThumbnailUrl('dQw4w9WgXcQ', 'mqdefault')).toBe(
      'https://i.ytimg.com/vi/dQw4w9WgXcQ/mqdefault.jpg',
    )
  })

  it('builds youtube-nocookie embed URL with privacy and playback params', () => {
    const url = buildYouTubeEmbedUrl('dQw4w9WgXcQ', {
      startSeconds: 47.9,
      origin: 'https://app.larsanacare.com.br',
    })
    const parsed = new URL(url)
    expect(parsed.origin).toBe('https://www.youtube-nocookie.com')
    expect(parsed.pathname).toBe('/embed/dQw4w9WgXcQ')
    expect(parsed.searchParams.get('rel')).toBe('0')
    expect(parsed.searchParams.get('playsinline')).toBe('1')
    expect(parsed.searchParams.get('enablejsapi')).toBe('1')
    expect(parsed.searchParams.get('origin')).toBe('https://app.larsanacare.com.br')
    expect(parsed.searchParams.get('start')).toBe('47')
  })

  it('omits non-http origin and zero startSeconds', () => {
    const url = buildYouTubeEmbedUrl('dQw4w9WgXcQ', {
      startSeconds: 0,
      origin: 'capacitor://localhost',
    })
    const parsed = new URL(url)
    expect(parsed.searchParams.get('origin')).toBeNull()
    expect(parsed.searchParams.get('start')).toBeNull()
  })
})

describe('video progress and resume helpers', () => {
  it('computes clamped video progress percentage', () => {
    expect(computeVideoProgressPercent(0, 100)).toBe(0)
    expect(computeVideoProgressPercent(45, 100)).toBe(45)
    expect(computeVideoProgressPercent(90, 100)).toBe(90)
    expect(computeVideoProgressPercent(120, 100)).toBe(100)
    expect(computeVideoProgressPercent(-5, 100)).toBe(0)
    expect(computeVideoProgressPercent(50, 0)).toBe(0)
    expect(computeVideoProgressPercent(Number.NaN, 100)).toBe(0)
  })

  it('resolves safe resume position without getting stuck at video end', () => {
    expect(resolveResumePositionSeconds(0, 200)).toBe(0)
    expect(resolveResumePositionSeconds(3, 200)).toBe(0)
    expect(resolveResumePositionSeconds(65.8, 200)).toBe(65)
    expect(resolveResumePositionSeconds(196, 200)).toBe(0)
    expect(resolveResumePositionSeconds(200, 200)).toBe(0)
    expect(resolveResumePositionSeconds(42, null)).toBe(42)
  })

  it('formats durations as mm:ss', () => {
    expect(formatDurationMinutesSeconds(0)).toBe('0:00')
    expect(formatDurationMinutesSeconds(65)).toBe('1:05')
    expect(formatDurationMinutesSeconds(228)).toBe('3:48')
  })
})

describe('normalizeAcademyStoragePath', () => {
  it('extracts relative object path from legacy Supabase public URL', () => {
    const publicUrl =
      'https://kispjnlmklzfhxhtdyvm.supabase.co/storage/v1/object/public/academy-content/courses/7e10/lessons/1793-regra-dos-7.pdf'
    expect(normalizeAcademyStoragePath(publicUrl)).toBe('courses/7e10/lessons/1793-regra-dos-7.pdf')
  })

  it('extracts relative object path from Supabase signed URL', () => {
    const signedUrl =
      'https://kispjnlmklzfhxhtdyvm.supabase.co/storage/v1/object/sign/academy-content/courses/7e10/lessons/1793-regra.pdf?token=abc.def'
    expect(normalizeAcademyStoragePath(signedUrl)).toBe('courses/7e10/lessons/1793-regra.pdf')
  })

  it('keeps clean relative paths normalized', () => {
    expect(normalizeAcademyStoragePath('/courses/7e10/lessons/doc.pdf')).toBe(
      'courses/7e10/lessons/doc.pdf',
    )
    expect(normalizeAcademyStoragePath('courses/7e10/lessons/doc.pdf')).toBe(
      'courses/7e10/lessons/doc.pdf',
    )
  })

  it('returns null for empty input', () => {
    expect(normalizeAcademyStoragePath('')).toBeNull()
    expect(normalizeAcademyStoragePath(null)).toBeNull()
  })
})

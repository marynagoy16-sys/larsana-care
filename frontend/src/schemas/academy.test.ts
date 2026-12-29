import { describe, expect, it } from 'vitest'
import { lessonFormSchema } from '@/schemas/academy'

const baseLesson = {
  slug: 'bem-vindo',
  title: 'Bem-vindos à Larsana Care',
  description: 'Apresentação inicial',
  content_type: 'video' as const,
  content: '',
  storage_path: null,
  video_provider: 'youtube' as const,
  youtube_url: 'https://youtu.be/dQw4w9WgXcQ',
  duration_seconds: 228,
  sort_order: 1,
  is_published: true,
}

describe('lessonFormSchema YouTube validation', () => {
  it('accepts a published YouTube video lesson with valid link', () => {
    const result = lessonFormSchema.safeParse(baseLesson)
    expect(result.success).toBe(true)
  })

  it('rejects a YouTube video lesson with invalid link', () => {
    const result = lessonFormSchema.safeParse({
      ...baseLesson,
      youtube_url: 'https://vimeo.com/123456789',
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues[0]?.path).toEqual(['youtube_url'])
    }
  })

  it('blocks publishing a YouTube video lesson without link', () => {
    const result = lessonFormSchema.safeParse({
      ...baseLesson,
      youtube_url: '',
      is_published: true,
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues[0]?.path).toEqual(['youtube_url'])
    }
  })

  it('allows saving an unpublished draft video lesson without YouTube link yet', () => {
    const result = lessonFormSchema.safeParse({
      ...baseLesson,
      youtube_url: '',
      is_published: false,
    })
    expect(result.success).toBe(true)
  })

  it('allows storage video and PDF lessons without youtube_url', () => {
    expect(
      lessonFormSchema.safeParse({
        ...baseLesson,
        video_provider: 'storage',
        youtube_url: '',
        storage_path: 'courses/abc/lessons/video.mp4',
      }).success,
    ).toBe(true)

    expect(
      lessonFormSchema.safeParse({
        ...baseLesson,
        content_type: 'pdf',
        video_provider: 'storage',
        youtube_url: '',
        storage_path: 'courses/abc/lessons/material.pdf',
      }).success,
    ).toBe(true)
  })
})

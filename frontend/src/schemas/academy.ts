import { z } from 'zod'
import { requiredString } from '@/schemas/common'
import { extractYouTubeVideoId } from '@/lib/youtube'

export const courseFormSchema = z.object({
  slug: z.string().min(1, 'Slug é obrigatório').regex(/^[a-z0-9-]+$/, 'Use apenas letras minúsculas, números e hífens'),
  title: requiredString('Título'),
  description: z.string().optional(),
  audience: z.enum(['pp', 'paciente']),
  is_mandatory: z.boolean(),
  is_published: z.boolean(),
  sort_order: z.coerce.number().int().min(0),
  estimated_minutes: z.coerce.number().int().min(0).optional().nullable(),
  points_award: z.coerce.number().int().min(0).default(200),
})

export const moduleFormSchema = z.object({
  code: requiredString('Código'),
  title: requiredString('Título'),
  description: z.string().optional(),
  sort_order: z.coerce.number().int().min(0),
})

export const lessonFormSchema = z
  .object({
    slug: z.string().min(1, 'Slug é obrigatório').regex(/^[a-z0-9-]+$/, 'Use apenas letras minúsculas, números e hífens'),
    title: requiredString('Título'),
    description: z.string().optional(),
    content_type: z.enum(['video', 'pdf', 'richtext', 'quiz', 'exercise_steps', 'ebook']),
    content: z.string().optional().nullable(),
    storage_path: z.string().optional().nullable(),
    video_provider: z.enum(['storage', 'youtube']).default('youtube'),
    youtube_url: z.string().optional().nullable(),
    duration_seconds: z.coerce.number().int().min(0).optional().nullable(),
    sort_order: z.coerce.number().int().min(0),
    is_published: z.boolean(),
  })
  .superRefine((values, ctx) => {
    if (values.content_type === 'video' && values.video_provider === 'youtube') {
      const rawUrl = (values.youtube_url ?? '').trim()
      if (rawUrl) {
        if (!extractYouTubeVideoId(rawUrl)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['youtube_url'],
            message:
              'Link do YouTube inválido. Cole um link (watch, youtu.be, shorts, embed ou live) ou o ID de 11 caracteres.',
          })
        }
      } else if (values.is_published) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['youtube_url'],
          message: 'Informe o link do YouTube antes de publicar a aula.',
        })
      }
    }
  })

export const categoryFormSchema = z.object({
  slug: z.string().min(1, 'Slug é obrigatório').regex(/^[a-z0-9-]+$/, 'Use apenas letras minúsculas, números e hífens'),
  code: requiredString('Código'),
  title: requiredString('Título'),
  description: z.string().optional(),
  sort_order: z.coerce.number().int().min(0),
  is_published: z.boolean(),
})

export const contentFormSchema = lessonFormSchema

export const weeklyPlanFormSchema = z.object({
  slug: z.string().min(1, 'Slug é obrigatório').regex(/^[a-z0-9-]+$/, 'Slug inválido'),
  code: requiredString('Código'),
  title: requiredString('Título'),
  description: z.string().optional(),
  sessions_per_week: z.coerce.number().int().min(1).max(7),
  minutes_per_session: z.coerce.number().int().min(1),
  sort_order: z.coerce.number().int().min(0),
  is_published: z.boolean(),
})

export const exerciseStepSchema = z.object({
  title: requiredString('Título do passo'),
  instruction: requiredString('Instrução', 2_000),
  durationSeconds: z.coerce.number().int().min(5),
})

export const quizQuestionSchema = z.object({
  question: requiredString('Pergunta', 1_000),
  options: z.array(z.string().min(1)).min(2),
  correctIndex: z.coerce.number().int().min(0),
})

export type CourseFormValues = z.infer<typeof courseFormSchema>
export type ModuleFormValues = z.infer<typeof moduleFormSchema>
export type LessonFormValues = z.infer<typeof lessonFormSchema>
export type CategoryFormValues = z.infer<typeof categoryFormSchema>
export type ContentFormValues = z.infer<typeof contentFormSchema>
export type WeeklyPlanFormValues = z.infer<typeof weeklyPlanFormSchema>

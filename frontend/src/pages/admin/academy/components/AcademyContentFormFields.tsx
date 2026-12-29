import { useCallback, useEffect, useRef, useState } from 'react'
import type { UseFormReturn } from 'react-hook-form'
import { CheckCircle2, Clock, Link2, Upload } from 'lucide-react'
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { YouTubeLessonPlayer } from '@/components/academy/YouTubeLessonPlayer'
import { extractYouTubeVideoId, formatDurationMinutesSeconds } from '@/lib/youtube'
import type { LessonFormValues } from '@/schemas/academy'
import type { AcademyContentType, ExerciseStep } from '@/types/academy'
import { AcademyMediaUploadField } from './AcademyMediaUploadField'
import { ExerciseStepsEditor } from './ExerciseStepsEditor'
import { QuizQuestionsEditor, type QuizQuestionForm } from './QuizQuestionsEditor'

const CONTENT_TYPES: AcademyContentType[] = ['video', 'pdf', 'richtext', 'quiz', 'exercise_steps', 'ebook']

interface AcademyContentFormFieldsProps {
  form: UseFormReturn<LessonFormValues>
  contentType: AcademyContentType
  mediaFolder: string
  steps: ExerciseStep[]
  onStepsChange: (steps: ExerciseStep[]) => void
  questions: QuizQuestionForm[]
  onQuestionsChange: (questions: QuizQuestionForm[]) => void
  publishedLabel?: string
  initialVideoExternalId?: string | null
}

export function AcademyContentFormFields({
  form,
  contentType,
  mediaFolder,
  steps,
  onStepsChange,
  questions,
  onQuestionsChange,
  publishedLabel = 'Publicada',
  initialVideoExternalId = null,
}: AcademyContentFormFieldsProps) {
  const videoProvider = form.watch('video_provider')
  const youtubeUrl = form.watch('youtube_url')
  const extractedVideoId = extractYouTubeVideoId(youtubeUrl)
  const [autoDetectedDuration, setAutoDetectedDuration] = useState<number | null>(null)
  const initialVideoIdRef = useRef<string | null>(initialVideoExternalId)

  useEffect(() => {
    initialVideoIdRef.current = initialVideoExternalId
    setAutoDetectedDuration(null)
  }, [initialVideoExternalId])

  useEffect(() => {
    setAutoDetectedDuration(null)
  }, [extractedVideoId])

  const handleContentTypeChange = (nextType: AcademyContentType) => {
    form.setValue('content_type', nextType, { shouldDirty: true })
    if (nextType === 'video' && !form.getValues('storage_path')) {
      form.setValue('video_provider', 'youtube', { shouldDirty: true })
    }
  }

  const handleDurationReady = useCallback(
    (detectedSeconds: number) => {
      if (detectedSeconds <= 0 || !extractedVideoId) return
      const currentDuration = Number(form.getValues('duration_seconds') ?? 0)
      const videoChanged = extractedVideoId !== initialVideoIdRef.current
      if (!currentDuration || currentDuration <= 0 || videoChanged) {
        form.setValue('duration_seconds', detectedSeconds, { shouldDirty: true })
        setAutoDetectedDuration(detectedSeconds)
      }
    },
    [extractedVideoId, form],
  )

  return (
    <div className="space-y-4">
      <FormField
        control={form.control}
        name="title"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Título</FormLabel>
            <FormControl>
              <Input {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <FormField
          control={form.control}
          name="slug"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Slug</FormLabel>
              <FormControl>
                <Input {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="content_type"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Tipo</FormLabel>
              <Select onValueChange={(v) => handleContentTypeChange(v as AcademyContentType)} value={field.value}>
                <FormControl>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {CONTENT_TYPES.map((t) => (
                    <SelectItem key={t} value={t}>
                      {t}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>

      <FormField
        control={form.control}
        name="description"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Descrição</FormLabel>
            <FormControl>
              <Textarea rows={2} {...field} />
            </FormControl>
          </FormItem>
        )}
      />

      {contentType === 'video' && (
        <div className="space-y-4 rounded-xl border border-border bg-muted/20 p-4">
          <div className="space-y-2">
            <p className="text-sm font-medium">Origem do vídeo</p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => form.setValue('video_provider', 'youtube', { shouldDirty: true })}
                className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition ${
                  videoProvider === 'youtube'
                    ? 'border-primary bg-primary text-primary-foreground shadow-xs'
                    : 'border-border bg-background text-foreground hover:bg-muted'
                }`}
              >
                <Link2 className="h-4 w-4" />
                Link do YouTube
              </button>
              <button
                type="button"
                onClick={() => form.setValue('video_provider', 'storage', { shouldDirty: true })}
                className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition ${
                  videoProvider === 'storage'
                    ? 'border-primary bg-primary text-primary-foreground shadow-xs'
                    : 'border-border bg-background text-foreground hover:bg-muted'
                }`}
              >
                <Upload className="h-4 w-4" />
                Enviar arquivo
              </button>
            </div>
          </div>

          {videoProvider === 'youtube' ? (
            <div className="space-y-3">
              <FormField
                control={form.control}
                name="youtube_url"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Link do YouTube</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        value={field.value ?? ''}
                        placeholder="https://youtu.be/... ou https://www.youtube.com/watch?v=..."
                      />
                    </FormControl>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      Suba o vídeo no YouTube Studio como <strong>Não listado</strong>, deixe{' '}
                      <strong>Permitir incorporação</strong> ligado, marque{' '}
                      <strong>Não é conteúdo para crianças</strong> e cole o link aqui.
                    </p>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {youtubeUrl && !extractedVideoId && (
                <p className="text-xs text-destructive">
                  Não foi possível identificar o vídeo. Use um link do YouTube (watch, youtu.be, shorts, embed ou live) ou o ID de 11 caracteres.
                </p>
              )}

              {extractedVideoId && (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      ID do YouTube: <code className="rounded bg-muted px-1.5 py-0.5">{extractedVideoId}</code>
                    </span>
                    {autoDetectedDuration ? (
                      <span className="inline-flex items-center gap-1 text-muted-foreground">
                        <Clock className="h-3.5 w-3.5" />
                        Duração preenchida: {formatDurationMinutesSeconds(autoDetectedDuration)}
                      </span>
                    ) : null}
                  </div>
                  <YouTubeLessonPlayer
                    videoId={extractedVideoId}
                    preview
                    onDurationReady={handleDurationReady}
                  />
                </div>
              )}
            </div>
          ) : (
            <FormField
              control={form.control}
              name="storage_path"
              render={({ field }) => (
                <FormItem>
                  <AcademyMediaUploadField
                    folder={mediaFolder}
                    value={field.value}
                    onChange={field.onChange}
                    accept="video/mp4,video/webm"
                    label="Arquivo de vídeo (MP4 / WebM)"
                    helperText="Opção secundária para arquivos pequenos (até 100 MB). Para aulas maiores, prefira Link do YouTube."
                  />
                </FormItem>
              )}
            />
          )}
        </div>
      )}

      {(contentType === 'pdf' || contentType === 'ebook') && (
        <FormField
          control={form.control}
          name="storage_path"
          render={({ field }) => (
            <FormItem>
              <AcademyMediaUploadField
                folder={mediaFolder}
                value={field.value}
                onChange={field.onChange}
                accept="application/pdf"
                label={contentType === 'pdf' ? 'Arquivo PDF' : 'Arquivo E-book (PDF)'}
              />
            </FormItem>
          )}
        />
      )}

      {contentType === 'richtext' && (
        <FormField
          control={form.control}
          name="content"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Conteúdo HTML</FormLabel>
              <FormControl>
                <Textarea rows={6} {...field} value={field.value ?? ''} />
              </FormControl>
            </FormItem>
          )}
        />
      )}

      {contentType === 'exercise_steps' && <ExerciseStepsEditor steps={steps} onChange={onStepsChange} />}
      {contentType === 'quiz' && <QuizQuestionsEditor questions={questions} onChange={onQuestionsChange} />}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <FormField
          control={form.control}
          name="duration_seconds"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Duração (seg)</FormLabel>
              <FormControl>
                <Input type="number" {...field} value={field.value ?? ''} />
              </FormControl>
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="sort_order"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Ordem</FormLabel>
              <FormControl>
                <Input type="number" {...field} />
              </FormControl>
            </FormItem>
          )}
        />
      </div>

      <FormField
        control={form.control}
        name="is_published"
        render={({ field }) => (
          <FormItem className="flex items-center justify-between rounded-lg border p-3">
            <FormLabel>{publishedLabel}</FormLabel>
            <FormControl>
              <Switch checked={field.value} onCheckedChange={field.onChange} />
            </FormControl>
          </FormItem>
        )}
      />
    </div>
  )
}

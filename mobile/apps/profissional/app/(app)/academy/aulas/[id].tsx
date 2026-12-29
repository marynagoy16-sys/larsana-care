import { useCallback, useEffect, useRef, useState } from 'react'
import { ActivityIndicator, Alert, Linking, Pressable, ScrollView, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, CheckCircle2, FileText } from 'lucide-react-native'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import {
  YouTubeLessonPlayer,
  type VideoProgressUpdate,
} from '@/components/academy/YouTubeLessonPlayer'
import {
  ensureEnrollment,
  getAcademyMediaSignedUrl,
  getCurrentProfessionalId,
  getLessonById,
  getLessonProgress,
  markLessonComplete,
  saveLessonProgress,
} from '@/services/academy'

export default function AcademyLessonScreen() {
  const router = useRouter()
  const queryClient = useQueryClient()
  const { id } = useLocalSearchParams<{ id: string }>()
  const [openingMedia, setOpeningMedia] = useState(false)
  const [watchedPercent, setWatchedPercent] = useState(0)
  const lastPositionRef = useRef(0)
  const maxPercentRef = useRef(0)

  const profQuery = useQuery({
    queryKey: ['pp', 'professionalId'],
    queryFn: getCurrentProfessionalId,
  })

  const lessonQuery = useQuery({
    queryKey: ['academy', 'lesson', id],
    queryFn: () => getLessonById(id!),
    enabled: !!id,
  })

  const courseId = lessonQuery.data?.course_id
  const professionalId = profQuery.data

  const enrollmentQuery = useQuery({
    queryKey: ['academy', 'enrollment', courseId, professionalId],
    queryFn: () => ensureEnrollment(courseId!, professionalId!),
    enabled: Boolean(courseId && professionalId),
  })

  const enrollmentId = enrollmentQuery.data?.id

  const progressQuery = useQuery({
    queryKey: ['academy', 'lesson-progress', enrollmentId, id],
    queryFn: () => getLessonProgress(enrollmentId!, id!),
    enabled: Boolean(enrollmentId && id),
  })

  useEffect(() => {
    const initialPercent = progressQuery.data?.progress_percent ?? 0
    const initialPos = progressQuery.data?.last_position_seconds ?? 0
    maxPercentRef.current = initialPercent
    lastPositionRef.current = initialPos
    setWatchedPercent(initialPercent)
  }, [id, progressQuery.data?.progress_percent, progressQuery.data?.last_position_seconds])

  const handleVideoProgress = useCallback(
    (update: VideoProgressUpdate) => {
      lastPositionRef.current = update.currentSeconds
      const nextPercent = Math.max(maxPercentRef.current, update.progressPercent)
      maxPercentRef.current = nextPercent
      setWatchedPercent(nextPercent)

      if (!enrollmentId || !id) return
      void saveLessonProgress(enrollmentId, id, nextPercent, update.currentSeconds).catch(() => {
        // Silent background progress sync failure
      })
    },
    [enrollmentId, id],
  )

  const handleOpenSignedMedia = async (storagePath: string) => {
    setOpeningMedia(true)
    try {
      const signedUrl = await getAcademyMediaSignedUrl(storagePath)
      await Linking.openURL(signedUrl)
    } catch (e) {
      Alert.alert('Erro', e instanceof Error ? e.message : 'Não foi possível abrir o arquivo.')
    } finally {
      setOpeningMedia(false)
    }
  }

  const completeMutation = useMutation({
    mutationFn: async () => {
      const lesson = lessonQuery.data
      if (!lesson?.course_id || !professionalId) throw new Error('Dados incompletos')
      const enrollment = enrollmentQuery.data ?? (await ensureEnrollment(lesson.course_id, professionalId))
      await markLessonComplete(enrollment.id, lesson.id, lastPositionRef.current)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['academy'] })
      router.back()
    },
  })

  const loading =
    profQuery.isLoading ||
    lessonQuery.isLoading ||
    (Boolean(courseId && professionalId) && enrollmentQuery.isLoading) ||
    (Boolean(enrollmentId && id) && progressQuery.isLoading)

  const lesson = lessonQuery.data
  const isCompleted = Boolean(progressQuery.data?.completed_at)
  const isYouTubeVideo =
    lesson?.content_type === 'video' &&
    lesson.video_provider === 'youtube' &&
    Boolean(lesson.video_external_id)
  const isStorageVideo =
    lesson?.content_type === 'video' && !isYouTubeVideo && Boolean(lesson.storage_path)
  const isPdfOrEbook =
    (lesson?.content_type === 'pdf' || lesson?.content_type === 'ebook') &&
    Boolean(lesson.storage_path)

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['bottom']}>
      <PageHeader>
        <View className="flex-row items-center gap-2">
          <Pressable onPress={() => router.back()} className="p-2">
            <ArrowLeft size={22} color="#095742" />
          </Pressable>
          <Text className="flex-1 text-lg font-semibold text-foreground" numberOfLines={1}>
            {lesson?.title ?? 'Aula'}
          </Text>
        </View>
      </PageHeader>

      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color="#095742" />
        </View>
      ) : !lesson ? (
        <View className="flex-1 items-center justify-center px-6">
          <Text className="text-center text-sm text-muted-foreground">
            Aula não encontrada ou indisponível.
          </Text>
        </View>
      ) : (
        <ScrollView className="flex-1 px-4" contentContainerClassName="gap-4 pb-8">
          {lesson.description ? (
            <Text className="text-sm text-muted-foreground">{lesson.description}</Text>
          ) : null}

          {isYouTubeVideo ? (
            <YouTubeLessonPlayer
              videoId={lesson.video_external_id!}
              initialPositionSeconds={progressQuery.data?.last_position_seconds ?? 0}
              knownDurationSeconds={lesson.duration_seconds}
              onProgress={handleVideoProgress}
            />
          ) : isStorageVideo ? (
            <View className="rounded-xl border border-border bg-card p-4 gap-3">
              <Text className="text-sm text-foreground">Vídeo hospedado na plataforma.</Text>
              <Button
                variant="outline"
                loading={openingMedia}
                onPress={() => void handleOpenSignedMedia(lesson.storage_path!)}
              >
                Abrir vídeo
              </Button>
            </View>
          ) : isPdfOrEbook ? (
            <View className="rounded-xl border border-border bg-card p-4 gap-3">
              <View className="flex-row items-center gap-2.5">
                <FileText size={20} color="#095742" />
                <Text className="flex-1 text-sm font-medium text-foreground">
                  {lesson.content_type === 'ebook' ? 'E-book de apoio (PDF)' : 'Material de apoio (PDF)'}
                </Text>
              </View>
              <Button
                variant="outline"
                loading={openingMedia}
                onPress={() => void handleOpenSignedMedia(lesson.storage_path!)}
              >
                {lesson.content_type === 'ebook' ? 'Abrir e-book' : 'Abrir PDF'}
              </Button>
            </View>
          ) : lesson.content ? (
            <View className="rounded-xl border border-border bg-card p-4">
              <Text className="text-sm leading-6 text-foreground">
                {lesson.content.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()}
              </Text>
            </View>
          ) : (
            <View className="rounded-xl border border-dashed border-border bg-muted/20 px-5 py-8">
              <Text className="text-center text-sm text-muted-foreground">
                Conteúdo desta aula em preparação.
              </Text>
            </View>
          )}

          {lesson.content_type === 'video' && (watchedPercent > 0 || isCompleted) ? (
            <View className="gap-1.5">
              <View className="flex-row items-center justify-between">
                <Text className="text-xs text-muted-foreground">Progresso do vídeo</Text>
                <Text className="text-xs font-medium text-foreground">
                  {isCompleted ? 100 : watchedPercent}%
                </Text>
              </View>
              <View className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <View
                  className="h-full rounded-full bg-primary"
                  style={{ width: `${isCompleted ? 100 : watchedPercent}%` }}
                />
              </View>
            </View>
          ) : null}

          {isCompleted ? (
            <View className="flex-row items-center gap-2">
              <CheckCircle2 size={16} color="#047857" />
              <Text className="text-sm font-medium text-emerald-700">Aula concluída</Text>
            </View>
          ) : null}

          <Button
            variant="default"
            onPress={() => completeMutation.mutate()}
            loading={completeMutation.isPending}
            className="w-full"
          >
            {isCompleted ? 'Concluída' : 'Marcar como concluída'}
          </Button>
        </ScrollView>
      )}
    </SafeAreaView>
  )
}

import { useEffect, useState } from 'react'
import { ActivityIndicator, Alert, Linking, Platform, Text, View } from 'react-native'
import { useQuery } from '@tanstack/react-query'
import { Video, ResizeMode } from 'expo-av'
import { Button } from '@/components/ui/Button'
import {
  YouTubeLessonPlayer,
  type VideoProgressUpdate,
} from '@/components/larsanapill/YouTubeLessonPlayer'
import {
  getAcademyMediaSignedUrl,
  parseExerciseSteps,
} from '@/services/larsanapill'
import type { LarsanaPillContent } from '@/types/content'

interface LarsanaPillContentPlayerProps {
  content: LarsanaPillContent
  completing?: boolean
  onComplete: () => void
  preview?: boolean
  isCompleted?: boolean
  initialPositionSeconds?: number
  initialProgressPercent?: number
  onVideoProgress?: (update: VideoProgressUpdate) => void
}

export function LarsanaPillContentPlayer({
  content,
  completing,
  onComplete,
  preview = false,
  isCompleted = false,
  initialPositionSeconds = 0,
  initialProgressPercent = 0,
  onVideoProgress,
}: LarsanaPillContentPlayerProps) {
  const [openingDoc, setOpeningDoc] = useState(false)
  const [watchedPercent, setWatchedPercent] = useState(initialProgressPercent)

  useEffect(() => {
    setWatchedPercent(initialProgressPercent)
  }, [content.id, initialProgressPercent])

  const exerciseSteps = content.content_type === 'exercise_steps' ? parseExerciseSteps(content.metadata) : []

  const isYouTubeVideo =
    content.content_type === 'video' &&
    content.video_provider === 'youtube' &&
    Boolean(content.video_external_id)

  const isStorageVideo =
    content.content_type === 'video' &&
    !isYouTubeVideo &&
    Boolean(content.storage_path)

  const signedVideoQuery = useQuery({
    queryKey: ['academy-media-signed-url', content.storage_path],
    queryFn: () => getAcademyMediaSignedUrl(content.storage_path!),
    enabled: isStorageVideo,
    staleTime: 45 * 60 * 1000,
  })

  const handleVideoProgress = (update: VideoProgressUpdate) => {
    setWatchedPercent((prev) => Math.max(prev, update.progressPercent))
    onVideoProgress?.(update)
  }

  const handleOpenSignedDocument = async () => {
    if (!content.storage_path) return
    setOpeningDoc(true)
    try {
      const signedUrl = await getAcademyMediaSignedUrl(content.storage_path)
      await Linking.openURL(signedUrl)
    } catch (e) {
      Alert.alert('Erro', e instanceof Error ? e.message : 'Não foi possível abrir o documento.')
    } finally {
      setOpeningDoc(false)
    }
  }

  return (
    <View className="gap-4">
      {isYouTubeVideo ? (
        <YouTubeLessonPlayer
          videoId={content.video_external_id!}
          initialPositionSeconds={initialPositionSeconds}
          knownDurationSeconds={content.duration_seconds}
          onProgress={preview ? undefined : handleVideoProgress}
          preview={preview}
        />
      ) : null}

      {isStorageVideo ? (
        signedVideoQuery.isLoading ? (
          <View className="h-[220px] items-center justify-center rounded-2xl border border-border bg-muted/30">
            <ActivityIndicator size="small" color="#095742" />
          </View>
        ) : signedVideoQuery.data ? (
          <View className="aspect-video overflow-hidden rounded-2xl border border-border bg-black">
            {Platform.OS === 'web' ? (
              <Text
                className="p-4 text-primary underline"
                onPress={() => void Linking.openURL(signedVideoQuery.data)}
              >
                Abrir vídeo
              </Text>
            ) : (
              <Video
                source={{ uri: signedVideoQuery.data }}
                useNativeControls
                resizeMode={ResizeMode.CONTAIN}
                style={{ width: '100%', height: 220 }}
              />
            )}
          </View>
        ) : (
          <View className="rounded-2xl border border-border bg-muted/30 p-5">
            <Text className="text-center text-sm text-muted-foreground">
              Não foi possível carregar o vídeo.
            </Text>
          </View>
        )
      ) : null}

      {content.content_type === 'video' && !isYouTubeVideo && !isStorageVideo ? (
        <View className="rounded-2xl border border-dashed border-border bg-muted/20 p-5">
          <Text className="text-center text-sm text-muted-foreground">Vídeo em preparação.</Text>
        </View>
      ) : null}

      {(content.content_type === 'pdf' || content.content_type === 'ebook') && content.storage_path ? (
        <Button variant="outline" loading={openingDoc} onPress={() => void handleOpenSignedDocument()}>
          Abrir documento
        </Button>
      ) : null}

      {content.content_type === 'richtext' && content.content ? (
        <View className="rounded-xl border border-border bg-card p-4">
          <Text className="text-sm leading-6 text-foreground">{content.content.replace(/<[^>]+>/g, ' ')}</Text>
        </View>
      ) : null}

      {content.content_type === 'exercise_steps' && exerciseSteps.length > 0 ? (
        <View className="gap-3">
          {exerciseSteps.map((step, index) => (
            <View key={index} className="rounded-xl border border-border bg-card p-4">
              <Text className="font-medium text-foreground">{step.title}</Text>
              <Text className="mt-1 text-sm text-muted-foreground">{step.instruction}</Text>
              <Text className="mt-2 text-xs text-muted-foreground">{step.durationSeconds}s</Text>
            </View>
          ))}
        </View>
      ) : null}

      {!preview && content.content_type === 'video' && (watchedPercent > 0 || isCompleted) ? (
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

      {!preview && content.content_type !== 'exercise_steps' ? (
        <Button onPress={onComplete} loading={completing}>
          {isCompleted ? 'Concluído' : 'Marcar como concluído'}
        </Button>
      ) : null}
    </View>
  )
}

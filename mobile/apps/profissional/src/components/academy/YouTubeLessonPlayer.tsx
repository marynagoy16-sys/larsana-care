import { useCallback, useEffect, useRef, useState } from 'react'
import { Linking, Platform, Text, View, useWindowDimensions } from 'react-native'
import YoutubePlayer, {
  PLAYER_STATES,
  type YoutubeIframeRef,
} from 'react-native-youtube-iframe'
import {
  buildYouTubeWatchUrl,
  computeVideoProgressPercent,
  isValidYouTubeVideoId,
  resolveResumePositionSeconds,
} from '@larsana/shared'
import { Button } from '@/components/ui/Button'

const PROGRESS_POLL_INTERVAL_MS = 15_000

export interface VideoProgressUpdate {
  currentSeconds: number
  durationSeconds: number
  progressPercent: number
  ended: boolean
}

interface YouTubeLessonPlayerProps {
  videoId: string
  initialPositionSeconds?: number
  knownDurationSeconds?: number | null
  onProgress?: (update: VideoProgressUpdate) => void
  preview?: boolean
}

function getMobileYouTubeErrorMessage(error: string): string {
  switch (error) {
    case 'invalid_parameter':
      return 'O identificador deste vídeo do YouTube é inválido.'
    case 'HTML5_error':
      return 'Não foi possível reproduzir este vídeo neste dispositivo.'
    case 'video_not_found':
      return 'Este vídeo foi removido ou está marcado como privado no YouTube.'
    case 'embed_not_allowed':
      return 'A incorporação deste vídeo está desativada no YouTube Studio.'
    default:
      return 'Este vídeo está indisponível no momento. Tente novamente em instantes.'
  }
}

export function YouTubeLessonPlayer({
  videoId,
  initialPositionSeconds = 0,
  knownDurationSeconds,
  onProgress,
  preview = false,
}: YouTubeLessonPlayerProps) {
  const { width: windowWidth } = useWindowDimensions()
  const [containerWidth, setContainerWidth] = useState(Math.max(200, windowWidth - 32))
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [retryKey, setRetryKey] = useState(0)

  const playerRef = useRef<YoutubeIframeRef | null>(null)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const onProgressRef = useRef(onProgress)
  const [startSeconds, setStartSeconds] = useState(() =>
    preview ? 0 : resolveResumePositionSeconds(initialPositionSeconds, knownDurationSeconds),
  )

  useEffect(() => {
    onProgressRef.current = onProgress
  }, [onProgress])

  const validId = isValidYouTubeVideoId(videoId) ? videoId.trim() : null
  const playerHeight = Math.max(200, Math.round((containerWidth * 9) / 16))

  const clearPolling = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current)
      intervalRef.current = null
    }
  }, [])

  const emitProgress = useCallback(
    async (ended: boolean) => {
      if (preview || !onProgressRef.current || !playerRef.current) return
      try {
        const [currentTime, duration] = await Promise.all([
          playerRef.current.getCurrentTime(),
          playerRef.current.getDuration(),
        ])
        if (!ended && (!Number.isFinite(duration) || duration <= 0)) return
        const durationSeconds = Number.isFinite(duration) ? Math.max(0, Math.round(duration)) : 0
        const currentSeconds = ended ? durationSeconds : Math.max(0, Math.floor(currentTime))
        const progressPercent = ended ? 100 : computeVideoProgressPercent(currentTime, duration)
        onProgressRef.current({
          currentSeconds,
          durationSeconds,
          progressPercent,
          ended,
        })
      } catch {
        // Ignore bridge race conditions during unmount
      }
    },
    [preview],
  )

  useEffect(() => {
    setErrorMessage(null)
    setStartSeconds(
      preview ? 0 : resolveResumePositionSeconds(initialPositionSeconds, knownDurationSeconds),
    )
    return () => {
      clearPolling()
    }
  }, [validId, preview, retryKey, clearPolling])

  const handleStateChange = useCallback(
    (state: PLAYER_STATES | string) => {
      if (state === PLAYER_STATES.PLAYING) {
        clearPolling()
        intervalRef.current = setInterval(() => {
          void emitProgress(false)
        }, PROGRESS_POLL_INTERVAL_MS)
      } else if (state === PLAYER_STATES.PAUSED) {
        clearPolling()
        void emitProgress(false)
      } else if (state === PLAYER_STATES.ENDED) {
        clearPolling()
        void emitProgress(true)
      }
    },
    [clearPolling, emitProgress],
  )

  if (!validId) {
    return (
      <View className="rounded-xl border border-border bg-muted/30 p-5">
        <Text className="text-center text-sm text-muted-foreground">
          Vídeo indisponível (identificador inválido).
        </Text>
      </View>
    )
  }

  if (Platform.OS === 'web') {
    return (
      <View className="rounded-xl border border-border bg-card p-4 gap-3">
        <Text className="text-sm text-muted-foreground">
          Assista à aula em vídeo no YouTube.
        </Text>
        <Button variant="outline" onPress={() => void Linking.openURL(buildYouTubeWatchUrl(validId))}>
          Abrir vídeo no YouTube
        </Button>
      </View>
    )
  }

  if (errorMessage) {
    return (
      <View className="rounded-xl border border-border bg-muted/30 p-5 gap-3">
        <Text className="text-center text-sm font-medium text-foreground">Vídeo indisponível</Text>
        <Text className="text-center text-xs text-muted-foreground">{errorMessage}</Text>
        <Button
          variant="outline"
          onPress={() => {
            setErrorMessage(null)
            setRetryKey((k) => k + 1)
          }}
        >
          Tentar novamente
        </Button>
      </View>
    )
  }

  return (
    <View
      className="w-full overflow-hidden rounded-xl border border-border bg-black"
      onLayout={(e) => {
        const measured = Math.floor(e.nativeEvent.layout.width)
        if (measured >= 200 && Math.abs(measured - containerWidth) > 2) {
          setContainerWidth(measured)
        }
      }}
    >
      <YoutubePlayer
        key={`${validId}-${retryKey}`}
        ref={playerRef}
        height={playerHeight}
        width={containerWidth}
        videoId={validId}
        initialPlayerParams={{
          rel: false,
          ...(startSeconds > 0 ? { start: startSeconds } : {}),
        }}
        onChangeState={handleStateChange}
        onError={(err: string) => {
          clearPolling()
          setErrorMessage(getMobileYouTubeErrorMessage(err))
        }}
        webViewProps={{
          allowsInlineMediaPlayback: true,
          mediaPlaybackRequiresUserAction: false,
        }}
      />
    </View>
  )
}

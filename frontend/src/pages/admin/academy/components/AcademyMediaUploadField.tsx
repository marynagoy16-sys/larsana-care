import { useRef, useState } from 'react'
import { ExternalLink, Loader2, Upload, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { openExternalUrl } from '@/lib/native'
import { uploadAcademyMedia } from '@/services/academyAdmin'
import { getAcademyMediaSignedUrl, getAcademyStorageFileName } from '@/services/academyMedia'

interface AcademyMediaUploadFieldProps {
  folder: string
  value?: string | null
  onChange: (storagePath: string | null) => void
  accept?: string
  label?: string
  helperText?: string
}

export function AcademyMediaUploadField({
  folder,
  value,
  onChange,
  accept = 'video/mp4,video/webm,application/pdf,image/*',
  label = 'Arquivo de mídia',
  helperText,
}: AcademyMediaUploadFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [opening, setOpening] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleFile = async (file: File) => {
    setUploading(true)
    setError(null)
    try {
      const storagePath = await uploadAcademyMedia(file, folder)
      onChange(storagePath)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Falha no upload')
    } finally {
      setUploading(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  const handleOpenCurrent = async () => {
    if (!value) return
    setOpening(true)
    setError(null)
    try {
      const signedUrl = await getAcademyMediaSignedUrl(value)
      await openExternalUrl(signedUrl)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível abrir o arquivo.')
    } finally {
      setOpening(false)
    }
  }

  const fileName = getAcademyStorageFileName(value)

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">{label}</p>
      {helperText && <p className="text-xs text-muted-foreground">{helperText}</p>}
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) void handleFile(file)
        }}
      />
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="rounded-full"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
        >
          {uploading ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Upload className="mr-1 h-4 w-4" />}
          {uploading ? 'Enviando…' : value ? 'Trocar arquivo' : 'Selecionar arquivo'}
        </Button>
        {value && (
          <>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="rounded-full text-primary"
              disabled={opening}
              onClick={() => void handleOpenCurrent()}
            >
              {opening ? (
                <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
              ) : (
                <ExternalLink className="mr-1 h-3.5 w-3.5" />
              )}
              <span className="truncate max-w-[220px]">{fileName || 'Abrir arquivo atual'}</span>
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8 rounded-full text-muted-foreground hover:text-destructive"
              aria-label="Remover arquivo"
              onClick={() => onChange(null)}
            >
              <X className="h-3.5 w-3.5" />
            </Button>
          </>
        )}
      </div>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  )
}

import { supabase } from '@/lib/supabase'
import { isExternalHttpUrl, normalizeAcademyStoragePath } from '@/lib/youtube'

export const ACADEMY_CONTENT_BUCKET = 'academy-content'

export async function getAcademyMediaSignedUrl(
  rawPath: string,
  expiresInSeconds = 3600,
): Promise<string> {
  const normalized = normalizeAcademyStoragePath(rawPath)
  if (!normalized) {
    throw new Error('Arquivo de mídia inválido.')
  }

  if (isExternalHttpUrl(normalized)) {
    return normalized
  }

  const { data, error } = await supabase.storage
    .from(ACADEMY_CONTENT_BUCKET)
    .createSignedUrl(normalized, expiresInSeconds)

  if (error) throw error
  if (!data?.signedUrl) {
    throw new Error('Não foi possível gerar o link temporário do arquivo.')
  }

  return data.signedUrl
}

export function getAcademyStorageFileName(rawPath: string | null | undefined): string {
  const normalized = normalizeAcademyStoragePath(rawPath)
  if (!normalized) return ''
  const lastSegment = normalized.split('/').pop() ?? normalized
  return lastSegment.replace(/^\d{10,}-/, '')
}

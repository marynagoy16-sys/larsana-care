import { sanitizeEmail } from '@/lib/sanitize'
import { supabase } from '@/lib/supabase'

export const EMAIL_ALREADY_REGISTERED_MESSAGE =
  'Este e-mail já está cadastrado. Use outro e-mail ou faça login na conta existente.'

export const EMAIL_IN_USE_BY_ANOTHER_ACCOUNT_MESSAGE =
  'Este e-mail já está cadastrado na base de login em outra conta. Informe um e-mail diferente.'

export function isValidEmailSyntax(email: string): boolean {
  const clean = sanitizeEmail(email)
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)
}

/**
 * Verifica diretamente na tabela `auth.users` (via RPC SECURITY DEFINER)
 * se o e-mail já está cadastrado na base de login.
 */
export async function checkAuthEmailExists(
  email: string,
  options?: { excludeUserId?: string | null },
): Promise<boolean> {
  const normalized = sanitizeEmail(email)
  if (!normalized) return false

  const { data, error } = await supabase.rpc('check_auth_email_exists' as never, {
    p_email: normalized,
    p_exclude_user_id: options?.excludeUserId ?? null,
  } as never)

  if (error) throw error
  return data === true
}

export async function assertAuthEmailAvailable(
  email: string | null | undefined,
  options?: { excludeUserId?: string | null; message?: string },
): Promise<void> {
  const normalized = email ? sanitizeEmail(email) : ''
  if (!normalized) return

  const exists = await checkAuthEmailExists(normalized, {
    excludeUserId: options?.excludeUserId,
  })

  if (exists) {
    throw new Error(options?.message ?? EMAIL_ALREADY_REGISTERED_MESSAGE)
  }
}

import { beforeEach, describe, expect, it, vi } from 'vitest'

const rpcMock = vi.fn()

vi.mock('@/lib/supabase', () => ({
  supabase: {
    rpc: (...args: unknown[]) => rpcMock(...args),
  },
}))

import {
  assertAuthEmailAvailable,
  checkAuthEmailExists,
  EMAIL_ALREADY_REGISTERED_MESSAGE,
  isValidEmailSyntax,
} from './authEmailCheck'

describe('authEmailCheck', () => {
  beforeEach(() => {
    rpcMock.mockReset()
  })

  it('validates basic email syntax', () => {
    expect(isValidEmailSyntax('user@larsanacare.com.br')).toBe(true)
    expect(isValidEmailSyntax('  USER@Example.com  ')).toBe(true)
    expect(isValidEmailSyntax('invalido')).toBe(false)
    expect(isValidEmailSyntax('')).toBe(false)
  })

  it('calls check_auth_email_exists RPC with normalized email', async () => {
    rpcMock.mockResolvedValue({ data: true, error: null })
    const exists = await checkAuthEmailExists('  Breno.Igor@SagittaDigital.com.br  ')

    expect(exists).toBe(true)
    expect(rpcMock).toHaveBeenCalledWith('check_auth_email_exists', {
      p_email: 'breno.igor@sagittadigital.com.br',
      p_exclude_user_id: null,
    })
  })

  it('throws clear PT-BR error when email already exists in auth.users', async () => {
    rpcMock.mockResolvedValue({ data: true, error: null })
    await expect(assertAuthEmailAvailable('jaexiste@exemplo.com')).rejects.toThrow(
      EMAIL_ALREADY_REGISTERED_MESSAGE,
    )
  })

  it('passes when email is available in auth.users', async () => {
    rpcMock.mockResolvedValue({ data: false, error: null })
    await expect(assertAuthEmailAvailable('novo@exemplo.com')).resolves.toBeUndefined()
  })
})

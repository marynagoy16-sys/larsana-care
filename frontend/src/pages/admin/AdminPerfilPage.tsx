import { useEffect, useState } from 'react'
import { Eye, EyeOff, KeyRound, Mail, ShieldCheck, User } from 'lucide-react'
import { toast } from 'sonner'
import { CrudScrollPageLayout } from '@/components/crud/list-page/CrudScrollPageLayout'
import { CascadeItem, CascadeReveal } from '@/components/motion/CascadeReveal'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAuth } from '@/hooks/useAuth'
import { supabase } from '@/lib/supabase'
import { mapSupabaseError } from '@/lib/supabase-errors'
import type { UserRole } from '@/types/auth'

const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Administrador',
  gestao: 'Gestão',
  financeiro: 'Financeiro',
  pp: 'Profissional Parceiro',
  paciente: 'Paciente / Responsável',
}

export function AdminPerfilPage() {
  const { user, profile, role, refreshProfile } = useAuth()
  const [fullName, setFullName] = useState(profile?.full_name ?? '')
  const [savingProfile, setSavingProfile] = useState(false)

  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [savingPassword, setSavingPassword] = useState(false)

  useEffect(() => {
    setFullName(profile?.full_name ?? '')
  }, [profile?.full_name])

  const displayName = profile?.full_name?.trim() || 'Usuário'
  const email = profile?.email ?? user?.email ?? ''
  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase() || 'U'

  const nameChanged = fullName.trim() !== (profile?.full_name ?? '').trim()

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    const cleanName = fullName.trim()
    if (cleanName.length < 2) {
      toast.error('Informe um nome válido.')
      return
    }
    if (!user?.id) return

    setSavingProfile(true)
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ full_name: cleanName })
        .eq('id', user.id)

      if (error) throw error

      await supabase.auth.updateUser({ data: { full_name: cleanName } }).catch(() => undefined)
      await refreshProfile()
      toast.success('Dados do perfil atualizados')
    } catch (error) {
      toast.error(mapSupabaseError(error instanceof Error ? error : null))
    } finally {
      setSavingProfile(false)
    }
  }

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()

    if (newPassword.length < 8) {
      toast.error('A nova senha deve ter pelo menos 8 caracteres.')
      return
    }
    if (newPassword !== confirmPassword) {
      toast.error('A confirmação da nova senha não confere.')
      return
    }

    setSavingPassword(true)
    try {
      const { error: updateError } = await supabase.auth.updateUser({
        password: newPassword,
      })

      if (updateError) throw updateError

      setNewPassword('')
      setConfirmPassword('')
      toast.success('Senha alterada com sucesso!')
    } catch (error) {
      toast.error(mapSupabaseError(error instanceof Error ? error : null))
    } finally {
      setSavingPassword(false)
    }
  }

  return (
    <CrudScrollPageLayout>
      <CascadeReveal className="mx-auto w-full max-w-2xl space-y-6 pb-8">
        <CascadeItem>
          <section className="rounded-xl border border-border bg-card p-5 space-y-5">
            <div className="flex items-center gap-4 border-b border-border/60 pb-4">
              <Avatar className="h-14 w-14 rounded-xl">
                <AvatarFallback className="rounded-xl bg-primary/10 text-base font-semibold text-primary">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-semibold text-base text-foreground truncate">{displayName}</h2>
                  {role ? (
                    <Badge variant="secondary" className="gap-1">
                      <ShieldCheck className="size-3" />
                      {ROLE_LABELS[role] ?? role}
                    </Badge>
                  ) : null}
                </div>
                <p className="flex items-center gap-1.5 text-sm text-muted-foreground truncate">
                  <Mail className="size-3.5 shrink-0" />
                  {email}
                </p>
              </div>
            </div>

            <form onSubmit={(e) => void handleSaveProfile(e)} className="space-y-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <User className="size-4 text-primary" />
                <span>Dados do perfil</span>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="admin-profile-name">Nome completo</Label>
                  <Input
                    id="admin-profile-name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    disabled={savingProfile}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="admin-profile-email">E-mail de acesso</Label>
                  <Input
                    id="admin-profile-email"
                    value={email}
                    disabled
                    readOnly
                    className="bg-muted/50"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <Button type="submit" disabled={savingProfile || !nameChanged}>
                  {savingProfile ? 'Salvando…' : 'Salvar alterações'}
                </Button>
              </div>
            </form>
          </section>
        </CascadeItem>

        <CascadeItem>
          <section className="rounded-xl border border-border bg-card p-5 space-y-4">
            <div className="space-y-1 border-b border-border/60 pb-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <KeyRound className="size-4 text-primary" />
                <span>Alterar senha</span>
              </div>
              <p className="text-xs text-muted-foreground">
                Use uma senha forte com pelo menos 8 caracteres.
              </p>
            </div>

            <form onSubmit={(e) => void handleChangePassword(e)} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="admin-new-password">Nova senha</Label>
                  <div className="relative">
                    <Input
                      id="admin-new-password"
                      type={showNewPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      disabled={savingPassword}
                      minLength={8}
                      placeholder="Mínimo 8 caracteres"
                      className="pr-10"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      aria-label={showNewPassword ? 'Ocultar nova senha' : 'Mostrar nova senha'}
                    >
                      {showNewPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="admin-confirm-password">Confirmar nova senha</Label>
                  <div className="relative">
                    <Input
                      id="admin-confirm-password"
                      type={showConfirmPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      disabled={savingPassword}
                      minLength={8}
                      placeholder="Repita a nova senha"
                      className="pr-10"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      aria-label={showConfirmPassword ? 'Ocultar confirmação' : 'Mostrar confirmação'}
                    >
                      {showConfirmPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex justify-end">
                <Button
                  type="submit"
                  disabled={savingPassword || !newPassword || !confirmPassword}
                >
                  {savingPassword ? 'Alterando senha…' : 'Alterar senha'}
                </Button>
              </div>
            </form>
          </section>
        </CascadeItem>
      </CascadeReveal>
    </CrudScrollPageLayout>
  )
}

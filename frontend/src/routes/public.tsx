import type { RouteObject } from 'react-router-dom'
import { lazyWithReload as lazy } from '@/lib/appUpdate'
import { GuestOnly } from '@/routes/guards/GuestOnly'
import { RequireAuth } from '@/routes/guards/RequireAuth'
import { comingSoonElement } from '@/routes/createComingSoonElement'
import { LoginPageLazy } from '@/pages/auth/LoginPageLazy'
import { StaffWebOnlyRoute } from '@/routes/guards/StaffWebOnlyRoute'

const SignupPageLazy = lazy(() =>
  import('@/pages/auth/SignupPage').then((m) => ({ default: m.SignupPage })),
)
const ForgotPasswordPageLazy = lazy(() =>
  import('@/pages/auth/ForgotPasswordPage').then((m) => ({ default: m.ForgotPasswordPage })),
)
const ResetPasswordPageLazy = lazy(() =>
  import('@/pages/auth/ResetPasswordPage').then((m) => ({ default: m.ResetPasswordPage })),
)
const PublicLegalTermPageLazy = lazy(() =>
  import('@/pages/auth/PublicLegalTermPage').then((m) => ({ default: m.PublicLegalTermPage })),
)
const ExcluirContaPageLazy = lazy(() =>
  import('@/pages/public/ExcluirContaPage').then((m) => ({ default: m.ExcluirContaPage })),
)

export const publicRoutes: RouteObject[] = [
  {
    path: '/login',
    element: (
      <GuestOnly>
        <LoginPageLazy />
      </GuestOnly>
    ),
  },
  {
    path: '/cadastro',
    element: (
      <GuestOnly>
        <SignupPageLazy />
      </GuestOnly>
    ),
  },
  {
    path: '/recuperar-senha',
    element: (
      <GuestOnly>
        <ForgotPasswordPageLazy />
      </GuestOnly>
    ),
  },
  {
    path: '/redefinir-senha',
    element: <ResetPasswordPageLazy />,
  },
  { path: '/termos-de-uso', element: <PublicLegalTermPageLazy /> },
  { path: '/politica-de-privacidade', element: <PublicLegalTermPageLazy /> },
  { path: '/termos-profissionais', element: <PublicLegalTermPageLazy /> },
  { path: '/privacidade-profissionais', element: <PublicLegalTermPageLazy /> },
  { path: '/politica-de-cookies', element: <PublicLegalTermPageLazy /> },
  { path: '/regras-cancelamento', element: <PublicLegalTermPageLazy /> },
  { path: '/excluir-conta', element: <ExcluirContaPageLazy /> },
  {
    path: '/acesso-plataforma-web',
    element: (
      <RequireAuth>
        <StaffWebOnlyRoute />
      </RequireAuth>
    ),
  },
  { path: '/aceite-termos', element: comingSoonElement() },
  { path: '/credenciamento-pendente', element: comingSoonElement() },
]

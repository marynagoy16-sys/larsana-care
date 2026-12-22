import { Suspense } from 'react'
import { PageSkeleton } from '@/components/shared/PageSkeleton'
import { lazyWithReload as lazy } from '@/lib/appUpdate'

const LoginPage = lazy(() => import('@/pages/auth/LoginPage').then((m) => ({ default: m.LoginPage })))

export function LoginPageLazy() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <LoginPage />
    </Suspense>
  )
}

import { Suspense } from 'react'
import { PageSkeleton } from '@/components/shared/PageSkeleton'
import { lazyWithReload as lazy } from '@/lib/appUpdate'

const ComingSoonPage = lazy(() =>
  import('@/pages/shared/ComingSoonPage').then((m) => ({ default: m.ComingSoonPage })),
)

export function ComingSoonSuspense() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ComingSoonPage />
    </Suspense>
  )
}

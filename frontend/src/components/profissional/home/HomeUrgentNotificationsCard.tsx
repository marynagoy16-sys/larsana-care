import { Link } from 'react-router-dom'
import { AlertTriangle, BellRing, CalendarClock, Check, ChevronRight, Clock } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { formatDateTime } from '@/lib/formatters'
import { cn } from '@/lib/utils'
import type { AppNotificationRow } from '@/services/notifications'

type HomeUrgentNotificationsCardProps = {
  notifications: AppNotificationRow[]
  onOpen: (notification: AppNotificationRow) => void
  onMarkRead: (id: string) => void
}

function NotificationCategoryIcon({ type }: { type: string | null }) {
  if (type === 'remarcacao' || type === 'remarcacao_pendente_aceite') {
    return <CalendarClock className="size-4" />
  }
  if (type === 'agendamento' || type === 'agendamento_confirmado') {
    return <Clock className="size-4" />
  }
  return <AlertTriangle className="size-4" />
}

export function HomeUrgentNotificationsCard({
  notifications,
  onOpen,
  onMarkRead,
}: HomeUrgentNotificationsCardProps) {
  if (notifications.length === 0) return null

  return (
    <section
      aria-label="Avisos importantes"
      className="rounded-xl border border-amber-300/80 bg-amber-50/75 dark:border-amber-800/60 dark:bg-amber-950/25 overflow-hidden"
    >
      <div className="flex items-center justify-between gap-3 border-b border-amber-200/80 dark:border-amber-900/50 px-4 py-3">
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300">
            <BellRing className="size-3.5" />
          </div>
          <h2 className="text-sm font-semibold text-foreground truncate">Avisos importantes</h2>
          <span className="shrink-0 rounded-full bg-amber-600 px-2 py-0.5 text-[11px] font-semibold text-white tabular-nums">
            {notifications.length}
          </span>
        </div>
        <Button variant="ghost" size="sm" className="h-auto shrink-0 px-0 text-xs text-primary" asChild>
          <Link to="/profissional/notificacoes">
            Ver todas
            <ChevronRight className="ml-0.5 size-3.5" />
          </Link>
        </Button>
      </div>

      <div className="divide-y divide-amber-200/60 dark:divide-amber-900/40">
        {notifications.map((notification) => {
          const isReschedule =
            notification.type === 'remarcacao' || notification.type === 'remarcacao_pendente_aceite'

          return (
            <div
              key={notification.id}
              className="flex items-start gap-2 px-3 py-3 transition-colors hover:bg-amber-100/50 dark:hover:bg-amber-900/20"
            >
              <button
                type="button"
                onClick={() => onOpen(notification)}
                className="flex min-w-0 flex-1 items-start gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-lg p-1 -m-1"
              >
                <div
                  className={cn(
                    'mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full',
                    isReschedule
                      ? 'bg-orange-500/15 text-orange-700 dark:text-orange-300'
                      : 'bg-primary/15 text-primary',
                  )}
                >
                  <NotificationCategoryIcon type={notification.type} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-foreground leading-snug">
                    {notification.title ?? 'Aviso importante'}
                  </p>
                  {notification.body ? (
                    <p className="mt-0.5 text-xs text-muted-foreground leading-relaxed line-clamp-2">
                      {notification.body}
                    </p>
                  ) : null}
                  {notification.created_at ? (
                    <p className="mt-1 text-[11px] text-muted-foreground/80">
                      {formatDateTime(notification.created_at)}
                    </p>
                  ) : null}
                </div>
                <ChevronRight className="mt-1 size-4 shrink-0 text-muted-foreground" />
              </button>

              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-8 shrink-0 text-muted-foreground hover:text-foreground"
                aria-label="Marcar aviso como lido"
                title="Marcar como lido"
                onClick={() => onMarkRead(notification.id)}
              >
                <Check className="size-4" />
              </Button>
            </div>
          )
        })}
      </div>
    </section>
  )
}

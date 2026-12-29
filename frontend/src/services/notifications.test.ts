import { describe, expect, it } from 'vitest'
import { isPpUrgentNotification, resolvePpNotificationHref } from './notifications'

describe('notifications helpers for PP', () => {
  it('classifies reschedule and scheduling notifications as urgent', () => {
    expect(isPpUrgentNotification({ type: 'remarcacao', title: 'Paciente solicitou remarcação' })).toBe(true)
    expect(isPpUrgentNotification({ type: 'agendamento', title: 'Envie horários da primeira terapia' })).toBe(true)
    expect(isPpUrgentNotification({ type: 'agendamento_confirmado', title: 'Horário confirmado' })).toBe(true)
    expect(isPpUrgentNotification({ type: 'geral', title: 'Paciente ainda não confirmou' })).toBe(true)
    expect(isPpUrgentNotification({ type: 'academy_reminder', title: 'Continue sua trilha' })).toBe(false)
    expect(isPpUrgentNotification({ type: 'repasse_liberado', title: 'Repasse liberado' })).toBe(false)
  })

  it('resolves direct navigation links for scheduling and reschedule alerts', () => {
    expect(
      resolvePpNotificationHref({
        type: 'remarcacao',
        title: 'Paciente solicitou remarcação',
        payload: { href: '/profissional/agenda/abc-123' },
      }),
    ).toBe('/profissional/agenda/abc-123')

    expect(
      resolvePpNotificationHref({
        type: 'agendamento',
        title: 'Envie horários da primeira terapia',
        payload: { demand_id: 'dem-1' },
      }),
    ).toBe('/profissional/demandas/dem-1/agendar')
  })
})

import { describe, expect, it } from 'vitest'
import {
  getTrackingCardSubtitle,
  resolveAssessmentTrackingOutcome,
  resolveTrackingStepStates,
} from '@/lib/assessmentTracking'

describe('assessmentTracking', () => {
  const now = new Date('2026-11-20T12:00:00.000Z')

  it('mantém em avaliação feita quando proposta ainda não foi enviada', () => {
    const input = { status: 'avaliacao_feita' }
    expect(resolveAssessmentTrackingOutcome(input, now)).toBe('awaiting_send')
    expect(resolveTrackingStepStates(input, now)).toEqual(['current', 'locked', 'locked', 'locked'])
  })

  it('avança para Em análise quando proposta foi enviada dentro do prazo de 5 dias úteis', () => {
    const input = {
      status: 'proposta_enviada',
      proposalSentAt: '2026-11-18T12:00:00.000Z',
      responseDeadlineAt: '2026-11-25T12:00:00.000Z',
    }
    expect(resolveAssessmentTrackingOutcome(input, now)).toBe('in_review')
    expect(resolveTrackingStepStates(input, now)).toEqual(['done', 'done', 'current', 'locked'])
  })

  it('identifica recusa negativa (respondida_nao ou familyResponse NAO)', () => {
    const byStatus = { status: 'respondida_nao', respondedAt: '2026-11-15T12:00:00.000Z' }
    expect(resolveAssessmentTrackingOutcome(byStatus, now)).toBe('declined')
    expect(resolveTrackingStepStates(byStatus, now)).toEqual(['done', 'done', 'done', 'declined'])
    expect(getTrackingCardSubtitle('declined')).toContain('encerrada')

    const byField = { status: 'proposta_enviada', familyResponse: 'NAO' }
    expect(resolveAssessmentTrackingOutcome(byField, now)).toBe('declined')
  })

  it('identifica aceite positivo (respondida_sim ou familyResponse SIM)', () => {
    const input = { status: 'respondida_sim', familyResponse: 'SIM' }
    expect(resolveAssessmentTrackingOutcome(input, now)).toBe('accepted')
    expect(resolveTrackingStepStates(input, now)).toEqual(['done', 'done', 'done', 'done'])
  })

  it('marca como prazo vencido quando status é vencida ou prazo já expirou em proposta_enviada', () => {
    expect(resolveAssessmentTrackingOutcome({ status: 'vencida' }, now)).toBe('expired')

    const overdueProposal = {
      status: 'proposta_enviada',
      proposalSentAt: '2026-11-09T12:00:00.000Z',
      responseDeadlineAt: '2026-11-16T12:00:00.000Z',
    }
    expect(resolveAssessmentTrackingOutcome(overdueProposal, now)).toBe('expired')
    expect(resolveTrackingStepStates(overdueProposal, now)).toEqual([
      'done',
      'done',
      'done',
      'expired',
    ])
  })

  it('marca como encerrado quando paciente está CANCELADO ou OBITO sem resposta prévia', () => {
    const cancelled = {
      status: 'proposta_enviada',
      proposalSentAt: '2026-11-18T12:00:00.000Z',
      patientCareStatus: 'CANCELADO',
    }
    expect(resolveAssessmentTrackingOutcome(cancelled, now)).toBe('cancelled')
    expect(resolveTrackingStepStates(cancelled, now)).toEqual([
      'done',
      'done',
      'locked',
      'cancelled',
    ])
  })
})

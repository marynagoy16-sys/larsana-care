import { describe, expect, it } from 'vitest'
import {
  isPPPatientNegativeAssessment,
  matchesPPPatientSituationFilter,
  ppPatientSituationLabels,
  resolvePPPatientSituation,
} from '@/lib/ppPatientSituation'

const openEvaluation = {
  evaluation_pending: true,
  latest_assessment_status: null,
  latest_cycle_status: null,
  latest_cycle_payment_status: null,
  pending_evolution_count: 0,
  care_status: 'ATIVO',
}

describe('resolvePPPatientSituation', () => {
  it('mostra avaliação pendente quando o paciente ativo ainda não tem avaliação', () => {
    expect(resolvePPPatientSituation(openEvaluation)).toBe('evaluation_pending')
  })

  it('mostra cancelado no óbito mesmo sem avaliação registrada', () => {
    expect(resolvePPPatientSituation({ ...openEvaluation, care_status: 'OBITO' })).toBe('cancelled')
  })

  it('mostra cancelado quando o cadastro já está cancelado e ainda há evolução em aberto', () => {
    expect(
      resolvePPPatientSituation({
        ...openEvaluation,
        care_status: 'CANCELADO',
        evaluation_pending: false,
        latest_assessment_status: 'avaliacao_feita',
        pending_evolution_count: 2,
      }),
    ).toBe('cancelled')
  })

  it('mantém Em análise enquanto proposta enviada está dentro dos 5 dias úteis', () => {
    const now = new Date('2026-11-12T12:00:00.000Z')
    const situation = resolvePPPatientSituation(
      {
        ...openEvaluation,
        evaluation_pending: false,
        latest_assessment_status: 'proposta_enviada',
        latest_assessment_proposal_sent_at: '2026-11-09T20:33:21.000Z',
        latest_assessment_response_deadline_at: '2026-11-16T00:00:00.000Z',
      },
      now,
    )
    expect(situation).toBe('proposal_review')
    expect(ppPatientSituationLabels[situation]).toBe('Em análise')
  })

  it('marca como Av. negativa quando proposta_enviada já ultrapassou o prazo de 5 dias úteis', () => {
    const now = new Date('2026-11-20T12:00:00.000Z')
    const situation = resolvePPPatientSituation(
      {
        ...openEvaluation,
        evaluation_pending: false,
        latest_assessment_status: 'proposta_enviada',
        latest_assessment_proposal_sent_at: '2026-11-09T20:33:21.000Z',
        latest_assessment_response_deadline_at: '2026-11-16T00:00:00.000Z',
      },
      now,
    )
    expect(situation).toBe('proposal_expired')
    expect(ppPatientSituationLabels[situation]).toBe('Av. negativa')
    expect(isPPPatientNegativeAssessment(situation)).toBe(true)
    expect(matchesPPPatientSituationFilter(situation, 'negative')).toBe(true)
    expect(matchesPPPatientSituationFilter(situation, 'proposal')).toBe(false)
  })

  it('marca como Av. negativa quando status é vencida ou respondida_nao', () => {
    const expired = resolvePPPatientSituation({
      ...openEvaluation,
      evaluation_pending: false,
      latest_assessment_status: 'vencida',
    })
    const declined = resolvePPPatientSituation({
      ...openEvaluation,
      evaluation_pending: false,
      latest_assessment_status: 'respondida_nao',
    })
    expect(expired).toBe('proposal_expired')
    expect(declined).toBe('proposal_declined')
    expect(ppPatientSituationLabels[expired]).toBe('Av. negativa')
    expect(ppPatientSituationLabels[declined]).toBe('Av. negativa')
  })
})

import { describe, expect, it } from 'vitest'
import { hasRegisteredAssessment } from '@/services/ppAgenda'
import { resolveAgendaDisplayStatus } from '@/lib/sessionStatus'

describe('hasRegisteredAssessment', () => {
  it('considera a avaliação registrada como evolução da sessão de avaliação', () => {
    expect(hasRegisteredAssessment([{ id: 'a1', status: 'respondida_sim' }])).toBe(true)
    expect(hasRegisteredAssessment([{ id: 'a1', status: 'avaliacao_feita' }])).toBe(true)
    expect(hasRegisteredAssessment([{ id: 'a1', status: 'em_analise' }])).toBe(true)
  })

  it('ignora avaliação cancelada ou ausente', () => {
    expect(hasRegisteredAssessment([{ id: 'a1', status: 'cancelada' }])).toBe(false)
    expect(hasRegisteredAssessment([])).toBe(false)
    expect(hasRegisteredAssessment(null)).toBe(false)
  })

  it('sessão de avaliação realizada com avaliação registrada não fica "Evolução pendente"', () => {
    const hasEvolution = hasRegisteredAssessment([{ id: 'a1', status: 'respondida_sim' }])
    expect(resolveAgendaDisplayStatus('realizada', hasEvolution)).toBe('realizada')
    expect(resolveAgendaDisplayStatus('realizada', false)).toBe('evolucao_pendente')
  })
})

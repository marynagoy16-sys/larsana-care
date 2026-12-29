import { describe, expect, it } from 'vitest'
import {
  cycleCompositionLabel,
  cycleTherapyProgress,
  cycleTherapyTotal,
  hasCycleStartedFirstTherapy,
  sessionDisplayLabel,
} from './cycleProgress'

describe('cycleProgress', () => {
  it('computes therapy totals with assessment discounted only on cycle 1', () => {
    expect(cycleTherapyTotal(1, 8)).toBe(7)
    expect(cycleTherapyTotal(1, 4)).toBe(3)
    expect(cycleTherapyTotal(2, 8)).toBe(8)
    expect(cycleTherapyTotal(3, 12)).toBe(12)
  })

  it('computes progress capped by cycle therapy total', () => {
    expect(cycleTherapyProgress(1, 8, 0)).toEqual({ done: 0, total: 7 })
    expect(cycleTherapyProgress(1, 8, 1)).toEqual({ done: 1, total: 7 })
    expect(cycleTherapyProgress(1, 8, 8)).toEqual({ done: 7, total: 7 })
    expect(cycleTherapyProgress(2, 8, 3)).toEqual({ done: 3, total: 8 })
  })

  it('formats composition labels for cycle 1 and subsequent cycles', () => {
    expect(cycleCompositionLabel(1, 8)).toBe('1 avaliação + 7 terapias')
    expect(cycleCompositionLabel(1, 4)).toBe('1 avaliação + 3 terapias')
    expect(cycleCompositionLabel(2, 8)).toBe('8 terapias')
  })

  it('formats session display labels consistently for PP and patient', () => {
    expect(sessionDisplayLabel(1, 1, true)).toBe('Avaliação inicial')
    expect(sessionDisplayLabel(1, 1, false)).toBe('Avaliação inicial')
    expect(sessionDisplayLabel(1, 2, false)).toBe('Terapia 1')
    expect(sessionDisplayLabel(1, 8, false)).toBe('Terapia 7')
    expect(sessionDisplayLabel(2, 1, false)).toBe('Terapia 1')
    expect(sessionDisplayLabel(2, 8, false)).toBe('Terapia 8')
  })

  it('detects whether the first non-assessment therapy has started', () => {
    expect(
      hasCycleStartedFirstTherapy([
        { is_assessment_session: true, status: 'realizada', check_in_at: '2026-12-23T14:00:00Z' },
        { is_assessment_session: false, status: 'prevista', check_in_at: null },
      ]),
    ).toBe(false)

    expect(
      hasCycleStartedFirstTherapy([
        { is_assessment_session: true, status: 'realizada', check_in_at: '2026-12-23T14:00:00Z' },
        { is_assessment_session: false, status: 'prevista', check_in_at: '2026-12-28T16:00:00Z' },
      ]),
    ).toBe(true)

    expect(
      hasCycleStartedFirstTherapy([
        { isAssessment: true, status: 'realizada' },
        { isAssessment: false, status: 'realizada' },
      ]),
    ).toBe(true)

    expect(
      hasCycleStartedFirstTherapy([
        { isAssessment: false, status: 'remarcada', check_in_at: null },
      ]),
    ).toBe(false)
  })
})

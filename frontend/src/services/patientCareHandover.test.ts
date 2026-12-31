import { describe, expect, it } from 'vitest'
import {
  PATIENT_CHANGE_REASONS,
  canSubmitPatientChange,
  patientChangeReasonLabels,
} from '@/services/patientCareHandover'

describe('troca de profissional pelo paciente', () => {
  it('exige o motivo descrito (mínimo de 5 caracteres)', () => {
    expect(canSubmitPatientChange('')).toBe(false)
    expect(canSubmitPatientChange('   ok  ')).toBe(false)
    expect(canSubmitPatientChange('Atrasos frequentes')).toBe(true)
  })

  it('tem rótulo para todos os motivos aceitos pelo banco', () => {
    for (const code of PATIENT_CHANGE_REASONS) {
      expect(patientChangeReasonLabels[code]).toBeTruthy()
    }
  })
})

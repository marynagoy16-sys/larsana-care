import { describe, expect, it } from 'vitest'
import { buildAssessmentPdfBytes, buildAssessmentPdfFileName } from './assessmentPdf'
import type { PatientFullAssessment } from '@/services/patientAssessments'

const sampleAssessment: PatientFullAssessment = {
  id: 'd65cf9da-e3c5-438d-94a3-5256df4ced0e',
  patient_id: '26ef65a2-733e-4057-98ed-0e2c6b0b4f9c',
  patient_name: 'Irarema Patero Gimenes',
  patient_cpf: '94743894891',
  patient_birth_date: '1945-05-12',
  patient_occupation: 'Aposentada da Brastemp',
  patient_address: 'Rua Cristóvão de Barros, 215, AP. 33, Assunção, São Bernardo do Campo/SP',
  region_code: 'B',
  region_name: 'Região B',
  city_name: 'São Bernardo do Campo',
  responsible_name: 'Caio Gimenes Camilo',
  evaluator_professional_id: 'd0905a9a-c55a-4a5f-bc85-9b551becba4f',
  evaluator_name: 'Marina Silva Batista',
  crefito_number: '277681-F',
  status: 'vencida',
  created_at: '2026-11-09T20:33:20.213162+00:00',
  proposal_sent_at: '2026-11-09T20:33:21.228505+00:00',
  response_deadline_at: '2026-11-16T00:00:00+00:00',
  family_response: null,
  responded_at: null,
  primary_diagnosis: 'Fadiga exacerbada a esforços de proporção média com episódios de esquecimento.',
  comorbidities: 'Hipertensão controlada',
  mobility: 'Deambula sem dispositivo de apoio',
  functionality: 'Paciente independente em casa, com fadiga em marcha prolongada.',
  prior_conditions: {
    hypertension: true,
    diabetes: false,
    high_cholesterol: false,
    cardiac_alteration: { present: true, details: 'Arritmia Cardíaca' },
    neurological_alteration: { present: false, details: null },
    pulmonary_alteration: { present: true, details: 'Edema agudo de pulmão (2025)' },
  },
  surgeries: [
    { name: 'Apendicectomia', year: 2010 },
    { name: 'Tireoidectomia', year: 2021 },
  ],
  clinical_content: 'Sinais vitais estáveis.\nOrientações sobre exercício físico seguro no ciclo ergômetro.',
  proposed_patient_level: 'N1',
  proposed_weekly_frequency: 1,
  proposed_session_count: 4,
  accepted_weekly_frequency: null,
}

describe('assessmentPdf', () => {
  it('builds a clean normalized PDF filename', () => {
    expect(buildAssessmentPdfFileName(sampleAssessment)).toBe(
      'avaliacao-clinica-irarema-patero-gimenes-2026-11-09.pdf',
    )
  })

  it('produces a valid PDF 1.4 binary with header, xref, EOF and clinical fields', () => {
    const bytes = buildAssessmentPdfBytes(sampleAssessment)
    const ascii = new TextDecoder('latin1').decode(bytes)

    expect(ascii.startsWith('%PDF-1.4\n')).toBe(true)
    expect(ascii.includes('xref\n')).toBe(true)
    expect(ascii.trimEnd().endsWith('%%EOF')).toBe(true)
    expect(ascii.includes('LARSANA CARE')).toBe(true)
    expect(ascii.includes('Irarema Patero Gimenes')).toBe(true)
    expect(ascii.includes('947.438.948-91')).toBe(true)
    expect(ascii.includes('Marina Silva Batista')).toBe(true)
    expect(ascii.includes('CREFITO 277681-F')).toBe(true)
    expect(ascii.includes('Tireoidectomia \\(2021\\)')).toBe(true)
  })

  it('paginates cleanly into multiple pages when clinical content is very long', () => {
    const longAssessment: PatientFullAssessment = {
      ...sampleAssessment,
      clinical_content: Array.from(
        { length: 65 },
        (_, i) => `Linha clínica ${i + 1}: evolução detalhada de força muscular, equilíbrio e marcha.`,
      ).join('\n'),
    }

    const bytes = buildAssessmentPdfBytes(longAssessment)
    const ascii = new TextDecoder('latin1').decode(bytes)
    const countMatch = ascii.match(/\/Count (\d+)/)
    const pageCount = countMatch ? Number(countMatch[1]) : 0

    expect(pageCount).toBeGreaterThanOrEqual(2)
    expect(ascii.includes(`de ${pageCount}`)).toBe(true)
  })
})

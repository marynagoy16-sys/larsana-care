import {
  assessmentStatusLabels,
  patientLevelLabels,
  proposedSessionCountLabels,
} from '@/constants/labels'
import {
  formatPriorConditionsSummary,
  parsePriorConditions,
  parseSurgeries,
} from '@/lib/assessmentPriorConditions'
import { formatCpf, formatDate } from '@/lib/formatters'
import type { PatientFullAssessment } from '@/services/patientAssessments'

// A4 em pontos PDF (72 pt/in)
const PAGE_WIDTH = 595.28
const PAGE_HEIGHT = 841.89
const MARGIN_X = 46
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_X * 2
const TOP_START_Y = PAGE_HEIGHT - 56
const FOOTER_LIMIT_Y = 66

const WIN_ANSI_EXTRA: Record<number, number> = {
  0x20ac: 0x80, // €
  0x201a: 0x82, // ‚
  0x0192: 0x83, // ƒ
  0x201e: 0x84, // „
  0x2026: 0x85, // …
  0x2020: 0x86, // †
  0x2021: 0x87, // ‡
  0x02c6: 0x88, // ˆ
  0x2030: 0x89, // ‰
  0x0160: 0x8a, // Š
  0x2039: 0x8b, // ‹
  0x0152: 0x8c, // Œ
  0x017d: 0x8e, // Ž
  0x2018: 0x91, // ‘
  0x2019: 0x92, // ’
  0x201c: 0x93, // “
  0x201d: 0x94, // ”
  0x2022: 0x95, // •
  0x2013: 0x96, // –
  0x2014: 0x97, // —
  0x02dc: 0x98, // ˜
  0x2122: 0x99, // ™
  0x0161: 0x9a, // š
  0x203a: 0x9b, // ›
  0x0153: 0x9c, // œ
  0x017e: 0x9e, // ž
  0x0178: 0x9f, // Ÿ
}

function toWinAnsiByte(codePoint: number): number {
  if (codePoint >= 0x20 && codePoint <= 0x7e) return codePoint
  if (codePoint >= 0xa0 && codePoint <= 0xff) return codePoint
  return WIN_ANSI_EXTRA[codePoint] ?? 0x3f // '?'
}

function encodePdfLiteral(text: string): number[] {
  const bytes: number[] = [0x28] // '('
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0x3f
    const byte = toWinAnsiByte(code)
    if (byte === 0x28 || byte === 0x29 || byte === 0x5c) {
      bytes.push(0x5c, byte)
    } else if (byte < 0x20 || byte > 0x7e) {
      const oct = byte.toString(8).padStart(3, '0')
      bytes.push(0x5c, oct.charCodeAt(0), oct.charCodeAt(1), oct.charCodeAt(2))
    } else {
      bytes.push(byte)
    }
  }
  bytes.push(0x29) // ')'
  return bytes
}

function asciiBytes(str: string): number[] {
  const out: number[] = []
  for (let i = 0; i < str.length; i += 1) {
    out.push(str.charCodeAt(i) & 0x7f)
  }
  return out
}

function approxCharWidth(ch: string, bold: boolean): number {
  const factor = bold ? 1.04 : 1.0
  if (ch === ' ') return 0.28 * factor
  if ('iIljtf!|.,;:\'`'.includes(ch)) return 0.28 * factor
  if ('r()-/[]1'.includes(ch)) return 0.36 * factor
  if ('mwMW@%#'.includes(ch)) return 0.82 * factor
  if (ch >= 'A' && ch <= 'Z') return 0.66 * factor
  return 0.53 * factor
}

function measureTextWidth(text: string, fontSize: number, bold: boolean): number {
  let width = 0
  for (const ch of text) {
    width += approxCharWidth(ch, bold) * fontSize
  }
  return width
}

function wrapText(text: string, maxWidth: number, fontSize: number, bold: boolean): string[] {
  const normalized = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').replace(/\t/g, '  ')
  const rawParagraphs = normalized.split('\n')
  const result: string[] = []

  for (const paragraph of rawParagraphs) {
    const trimmed = paragraph.trim()
    if (!trimmed) {
      result.push('')
      continue
    }

    const words = trimmed.split(/\s+/)
    let current = ''

    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word
      if (measureTextWidth(candidate, fontSize, bold) <= maxWidth) {
        current = candidate
        continue
      }

      if (current) {
        result.push(current)
      }

      if (measureTextWidth(word, fontSize, bold) <= maxWidth) {
        current = word
      } else {
        // Quebra palavra muito longa (ex.: URL ou texto sem espaços)
        let chunk = ''
        for (const ch of word) {
          if (measureTextWidth(chunk + ch, fontSize, bold) > maxWidth && chunk) {
            result.push(chunk)
            chunk = ch
          } else {
            chunk += ch
          }
        }
        current = chunk
      }
    }

    if (current) result.push(current)
  }

  return result
}

type FontKey = 'F1' | 'F2'

class SimplePdfDocument {
  private pages: number[][] = []
  private currentOps: number[] = []
  public cursorY = TOP_START_Y

  constructor() {
    this.startNewPage()
  }

  private pushAscii(cmd: string) {
    for (const b of asciiBytes(cmd)) this.currentOps.push(b)
  }

  public startNewPage() {
    this.currentOps = []
    this.pages.push(this.currentOps)
    this.cursorY = TOP_START_Y
  }

  public ensureSpace(neededPt: number) {
    if (this.cursorY - neededPt < FOOTER_LIMIT_Y) {
      this.startNewPage()
    }
  }

  public drawRect(
    x: number,
    y: number,
    w: number,
    h: number,
    rgb: [number, number, number],
  ) {
    this.pushAscii(
      `${rgb[0].toFixed(3)} ${rgb[1].toFixed(3)} ${rgb[2].toFixed(3)} rg `
        + `${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f\n`,
    )
  }

  public drawLine(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    rgb: [number, number, number],
    lineWidth = 0.7,
  ) {
    this.pushAscii(
      `${lineWidth.toFixed(2)} w `
        + `${rgb[0].toFixed(3)} ${rgb[1].toFixed(3)} ${rgb[2].toFixed(3)} RG `
        + `${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S\n`,
    )
  }

  public drawTextLine(
    text: string,
    x: number,
    y: number,
    fontSize: number,
    font: FontKey = 'F1',
    rgb: [number, number, number] = [0.11, 0.14, 0.13],
  ) {
    this.pushAscii(
      `BT ${rgb[0].toFixed(3)} ${rgb[1].toFixed(3)} ${rgb[2].toFixed(3)} rg `
        + `/${font} ${fontSize.toFixed(1)} Tf 1 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)} Tm `,
    )
    for (const b of encodePdfLiteral(text)) this.currentOps.push(b)
    this.pushAscii(' Tj ET\n')
  }

  public addSectionHeader(title: string) {
    this.ensureSpace(34)
    this.cursorY -= 8
    this.drawRect(MARGIN_X, this.cursorY - 5, CONTENT_WIDTH, 20, [0.93, 0.96, 0.95])
    this.drawRect(MARGIN_X, this.cursorY - 5, 3.5, 20, [0.06, 0.35, 0.28])
    this.drawTextLine(title.toUpperCase(), MARGIN_X + 10, this.cursorY + 1, 9.5, 'F2', [0.06, 0.35, 0.28])
    this.cursorY -= 20
  }

  public addKeyValue(label: string, value: string | null | undefined) {
    const clean = value?.trim()
    if (!clean) return
    const valueLines = wrapText(clean, CONTENT_WIDTH, 10, false)
    const blockHeight = 13 + valueLines.length * 14 + 6
    this.ensureSpace(Math.min(blockHeight, 64))

    this.drawTextLine(label, MARGIN_X, this.cursorY, 8.5, 'F2', [0.36, 0.42, 0.40])
    this.cursorY -= 13

    for (const line of valueLines) {
      if (!line) {
        this.cursorY -= 7
        continue
      }
      this.ensureSpace(16)
      this.drawTextLine(line, MARGIN_X, this.cursorY, 10, 'F1', [0.12, 0.15, 0.14])
      this.cursorY -= 14
    }
    this.cursorY -= 5
  }

  public addTwoColumnRow(
    leftLabel: string,
    leftValue: string | null | undefined,
    rightLabel: string,
    rightValue: string | null | undefined,
  ) {
    const leftClean = leftValue?.trim() || '—'
    const rightClean = rightValue?.trim() || '—'
    const colWidth = (CONTENT_WIDTH - 16) / 2
    const leftLines = wrapText(leftClean, colWidth, 10, false)
    const rightLines = wrapText(rightClean, colWidth, 10, false)
    const maxLines = Math.max(leftLines.length, rightLines.length, 1)
    const blockHeight = 13 + maxLines * 14 + 6
    this.ensureSpace(blockHeight)

    const rightX = MARGIN_X + colWidth + 16
    this.drawTextLine(leftLabel, MARGIN_X, this.cursorY, 8.5, 'F2', [0.36, 0.42, 0.40])
    this.drawTextLine(rightLabel, rightX, this.cursorY, 8.5, 'F2', [0.36, 0.42, 0.40])
    this.cursorY -= 13

    for (let i = 0; i < maxLines; i += 1) {
      if (leftLines[i]) {
        this.drawTextLine(leftLines[i], MARGIN_X, this.cursorY, 10, 'F1', [0.12, 0.15, 0.14])
      }
      if (rightLines[i]) {
        this.drawTextLine(rightLines[i], rightX, this.cursorY, 10, 'F1', [0.12, 0.15, 0.14])
      }
      this.cursorY -= 14
    }
    this.cursorY -= 4
  }

  public toBytes(footerLeft: string): Uint8Array {
    const totalPages = this.pages.length
    for (let idx = 0; idx < totalPages; idx += 1) {
      const pageOps = this.pages[idx]
      const prev = this.currentOps
      this.currentOps = pageOps
      this.drawLine(MARGIN_X, 46, PAGE_WIDTH - MARGIN_X, 46, [0.84, 0.87, 0.86], 0.6)
      this.drawTextLine(footerLeft, MARGIN_X, 32, 8, 'F1', [0.45, 0.50, 0.48])
      const pageLabel = `Página ${idx + 1} de ${totalPages}`
      const pageLabelWidth = measureTextWidth(pageLabel, 8, false)
      this.drawTextLine(
        pageLabel,
        PAGE_WIDTH - MARGIN_X - pageLabelWidth,
        32,
        8,
        'F1',
        [0.45, 0.50, 0.48],
      )
      this.currentOps = prev
    }

    // Objetos PDF:
    // 1: Catalog, 2: Pages, 3: Font F1 (Helvetica WinAnsi), 4: Font F2 (Helvetica-Bold WinAnsi)
    // Para cada página i: (5 + 2*i) = Page, (6 + 2*i) = Content stream
    const objects: number[][] = []
    const pageObjIds: number[] = []
    for (let i = 0; i < totalPages; i += 1) {
      pageObjIds.push(5 + i * 2)
    }

    objects.push(asciiBytes('<< /Type /Catalog /Pages 2 0 R >>'))
    objects.push(
      asciiBytes(
        `<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${totalPages} >>`,
      ),
    )
    objects.push(
      asciiBytes('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'),
    )
    objects.push(
      asciiBytes(
        '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
      ),
    )

    for (let i = 0; i < totalPages; i += 1) {
      const contentObjId = 6 + i * 2
      objects.push(
        asciiBytes(
          `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH.toFixed(2)} ${PAGE_HEIGHT.toFixed(2)}] `
            + `/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentObjId} 0 R >>`,
        ),
      )
      const streamBytes = this.pages[i]
      const streamObj = [
        ...asciiBytes(`<< /Length ${streamBytes.length} >>\nstream\n`),
        ...streamBytes,
        ...asciiBytes('endstream'),
      ]
      objects.push(streamObj)
    }

    const out: number[] = [...asciiBytes('%PDF-1.4\n'), 0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]
    const offsets: number[] = [0]

    for (let i = 0; i < objects.length; i += 1) {
      offsets.push(out.length)
      const objHeader = asciiBytes(`${i + 1} 0 obj\n`)
      const objFooter = asciiBytes('\nendobj\n')
      out.push(...objHeader, ...objects[i], ...objFooter)
    }

    const xrefStart = out.length
    out.push(...asciiBytes(`xref\n0 ${objects.length + 1}\n`))
    out.push(...asciiBytes('0000000000 65535 f \n'))
    for (let i = 1; i < offsets.length; i += 1) {
      out.push(...asciiBytes(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`))
    }

    out.push(
      ...asciiBytes(
        `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`,
      ),
    )

    return new Uint8Array(out)
  }
}

export function buildAssessmentPdfFileName(assessment: PatientFullAssessment): string {
  const slugName = assessment.patient_name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'paciente'

  const datePart = assessment.created_at
    ? assessment.created_at.slice(0, 10)
    : new Date().toISOString().slice(0, 10)

  return `avaliacao-clinica-${slugName}-${datePart}.pdf`
}

export function buildAssessmentPdfBytes(assessment: PatientFullAssessment): Uint8Array {
  const pdf = new SimplePdfDocument()

  // Faixa superior com identidade Larsana Care
  pdf.drawRect(0, PAGE_HEIGHT - 16, PAGE_WIDTH, 16, [0.06, 0.35, 0.28])

  pdf.drawTextLine('LARSANA CARE', MARGIN_X, PAGE_HEIGHT - 44, 11, 'F2', [0.06, 0.35, 0.28])
  pdf.drawTextLine(
    'Relatório de Avaliação Fisioterapêutica Domiciliar',
    MARGIN_X,
    PAGE_HEIGHT - 64,
    16,
    'F2',
    [0.09, 0.13, 0.12],
  )

  const statusLabel = assessmentStatusLabels[assessment.status] ?? assessment.status
  const dateLabel = formatDate(assessment.created_at)
  pdf.drawTextLine(
    `Realizada em ${dateLabel}  ·  Situação: ${statusLabel}`,
    MARGIN_X,
    PAGE_HEIGHT - 81,
    9.5,
    'F1',
    [0.36, 0.42, 0.40],
  )
  pdf.drawLine(MARGIN_X, PAGE_HEIGHT - 92, PAGE_WIDTH - MARGIN_X, PAGE_HEIGHT - 92, [0.82, 0.87, 0.85], 0.8)
  pdf.cursorY = PAGE_HEIGHT - 106

  // 1. Identificação do paciente
  pdf.addSectionHeader('1. Identificação do Paciente')
  pdf.addTwoColumnRow(
    'Paciente',
    assessment.patient_name,
    'CPF',
    assessment.patient_cpf ? formatCpf(assessment.patient_cpf) : 'Não informado',
  )
  pdf.addTwoColumnRow(
    'Data de nascimento',
    assessment.patient_birth_date ? formatDate(assessment.patient_birth_date) : 'Não informada',
    'Ocupação / Profissão',
    assessment.patient_occupation ?? 'Não informada',
  )
  if (assessment.responsible_name) {
    pdf.addKeyValue('Responsável', assessment.responsible_name)
  }
  const regionLabel = [
    assessment.region_code ? `Região ${assessment.region_code}` : null,
    assessment.city_name,
  ]
    .filter(Boolean)
    .join(' · ')
  pdf.addKeyValue('Endereço de atendimento', assessment.patient_address ?? regionLabel ?? null)

  // 2. Avaliação clínica
  pdf.addSectionHeader('2. Avaliação Clínica')
  pdf.addKeyValue('Diagnóstico principal / Queixa', assessment.primary_diagnosis)

  const functionality = assessment.functionality?.trim() || assessment.mobility?.trim()
  pdf.addKeyValue('Funcionalidade e mobilidade', functionality ?? 'Não informada')

  if (assessment.mobility?.trim() && assessment.functionality?.trim() && assessment.mobility.trim() !== assessment.functionality.trim()) {
    pdf.addKeyValue('Mobilidade', assessment.mobility)
  }

  if (assessment.comorbidities?.trim()) {
    pdf.addKeyValue('Comorbidades', assessment.comorbidities)
  }

  const priorConditions = formatPriorConditionsSummary(parsePriorConditions(assessment.prior_conditions))
  pdf.addKeyValue('Doenças prévias', priorConditions === '—' ? 'Nenhuma registrada' : priorConditions)

  const surgeries = parseSurgeries(assessment.surgeries)
  const surgeriesText =
    surgeries.length > 0
      ? surgeries.map((s) => `• ${s.name} (${s.year})`).join('\n')
      : 'Nenhuma registrada'
  pdf.addKeyValue('Cirurgias prévias', surgeriesText)

  if (assessment.clinical_content?.trim()) {
    pdf.addKeyValue('Descrição clínica e conduta da avaliação', assessment.clinical_content.trim())
  }

  // 3. Plano terapêutico proposto
  pdf.addSectionHeader('3. Plano Terapêutico Proposto')
  const levelLabel =
    patientLevelLabels[assessment.proposed_patient_level] ?? assessment.proposed_patient_level
  const sessionsLabel =
    proposedSessionCountLabels[assessment.proposed_session_count]
    ?? `${assessment.proposed_session_count} terapias`

  pdf.addTwoColumnRow(
    'Nível clínico',
    levelLabel,
    'Ciclo proposto',
    `${sessionsLabel} · ${assessment.proposed_weekly_frequency}x por semana`,
  )

  if (assessment.proposal_sent_at || assessment.response_deadline_at) {
    pdf.addTwoColumnRow(
      'Proposta enviada em',
      assessment.proposal_sent_at ? formatDate(assessment.proposal_sent_at) : '—',
      'Prazo de resposta',
      assessment.response_deadline_at ? formatDate(assessment.response_deadline_at) : '—',
    )
  }

  // 4. Profissional avaliador
  pdf.addSectionHeader('4. Profissional Avaliador')
  pdf.addTwoColumnRow(
    'Fisioterapeuta responsável',
    assessment.evaluator_name ?? 'Profissional parceiro Larsana Care',
    'Registro profissional',
    `CREFITO ${assessment.crefito_number}`,
  )

  const generatedDate = formatDate(new Date().toISOString())
  return pdf.toBytes(`Larsana Care · Avaliação clínica emitida em ${generatedDate}`)
}

export function downloadAssessmentPdf(assessment: PatientFullAssessment): void {
  const bytes = buildAssessmentPdfBytes(assessment)
  const arrayBuffer = bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength,
  ) as ArrayBuffer
  const blob = new Blob([arrayBuffer], { type: 'application/pdf' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = buildAssessmentPdfFileName(assessment)
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

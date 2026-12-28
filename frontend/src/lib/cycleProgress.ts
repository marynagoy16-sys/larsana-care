export function cycleTherapyTotal(cycleNumber: number, sessionCount: number): number {
  if (cycleNumber === 1) {
    return Math.max(sessionCount - 1, 1)
  }
  return sessionCount
}

export function cycleTherapyProgress(
  cycleNumber: number,
  sessionCount: number,
  completedTherapies: number,
) {
  const total = cycleTherapyTotal(cycleNumber, sessionCount)
  return { done: Math.min(Math.max(completedTherapies, 0), total), total }
}

export function cycleCompositionLabel(cycleNumber: number, sessionCount: number): string {
  if (cycleNumber === 1) {
    const therapies = cycleTherapyTotal(cycleNumber, sessionCount)
    return `1 avaliação + ${therapies} terapia${therapies === 1 ? '' : 's'}`
  }
  return `${sessionCount} terapia${sessionCount === 1 ? '' : 's'}`
}

export function sessionDisplayLabel(
  cycleNumber: number,
  sessionNumber: number,
  isAssessment = false,
) {
  if (isAssessment || (cycleNumber === 1 && sessionNumber === 1)) return 'Avaliação inicial'
  if (cycleNumber === 1) return `Terapia ${Math.max(sessionNumber - 1, 1)}`
  return `Terapia ${sessionNumber}`
}

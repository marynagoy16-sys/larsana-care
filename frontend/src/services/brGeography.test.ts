import { describe, expect, it } from 'vitest'
import {
  BRAZIL_STATES,
  filterMunicipalities,
  makeCityKey,
  normalizeSearchText,
  type BrMunicipalityOption,
} from './brGeography'

describe('brGeography', () => {
  it('lists all 27 Brazilian states including CE and SP', () => {
    expect(BRAZIL_STATES).toHaveLength(27)
    expect(BRAZIL_STATES.some((s) => s.code === 'CE' && s.name === 'Ceará')).toBe(true)
    expect(BRAZIL_STATES.some((s) => s.code === 'SP' && s.name === 'São Paulo')).toBe(true)
  })

  it('builds accent-insensitive composite keys per state', () => {
    expect(makeCityKey('São Luís', 'ma')).toBe('MA::sao luis')
    expect(makeCityKey('  Fortaleza  ', 'CE')).toBe('CE::fortaleza')
    expect(makeCityKey('Palmas', 'TO')).not.toBe(makeCityKey('Palmas', 'PR'))
    expect(normalizeSearchText('Ribeirão Pires')).toBe('ribeirao pires')
  })

  it('prioritizes prefix matches over substring matches when filtering municipalities', () => {
    const sample: BrMunicipalityOption[] = [
      { key: 'CE::nova fortaleza', name: 'Nova Fortaleza', state: 'CE', ibge_code: '2', sp_municipality_id: null },
      { key: 'CE::fortaleza', name: 'Fortaleza', state: 'CE', ibge_code: '2304400', sp_municipality_id: null },
      { key: 'CE::caucaia', name: 'Caucaia', state: 'CE', ibge_code: '2303709', sp_municipality_id: null },
    ]

    const result = filterMunicipalities(sample, 'forta')
    expect(result.map((r) => r.name)).toEqual(['Fortaleza', 'Nova Fortaleza'])
  })
})

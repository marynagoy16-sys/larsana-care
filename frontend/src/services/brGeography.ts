import { listSpMunicipalities } from '@/services/spGeography'

export type BrazilStateOption = {
  code: string
  name: string
}

export const BRAZIL_STATES: readonly BrazilStateOption[] = [
  { code: 'AC', name: 'Acre' },
  { code: 'AL', name: 'Alagoas' },
  { code: 'AP', name: 'Amapá' },
  { code: 'AM', name: 'Amazonas' },
  { code: 'BA', name: 'Bahia' },
  { code: 'CE', name: 'Ceará' },
  { code: 'DF', name: 'Distrito Federal' },
  { code: 'ES', name: 'Espírito Santo' },
  { code: 'GO', name: 'Goiás' },
  { code: 'MA', name: 'Maranhão' },
  { code: 'MT', name: 'Mato Grosso' },
  { code: 'MS', name: 'Mato Grosso do Sul' },
  { code: 'MG', name: 'Minas Gerais' },
  { code: 'PA', name: 'Pará' },
  { code: 'PB', name: 'Paraíba' },
  { code: 'PR', name: 'Paraná' },
  { code: 'PE', name: 'Pernambuco' },
  { code: 'PI', name: 'Piauí' },
  { code: 'RJ', name: 'Rio de Janeiro' },
  { code: 'RN', name: 'Rio Grande do Norte' },
  { code: 'RS', name: 'Rio Grande do Sul' },
  { code: 'RO', name: 'Rondônia' },
  { code: 'RR', name: 'Roraima' },
  { code: 'SC', name: 'Santa Catarina' },
  { code: 'SP', name: 'São Paulo' },
  { code: 'SE', name: 'Sergipe' },
  { code: 'TO', name: 'Tocantins' },
] as const

export type BrMunicipalityOption = {
  key: string
  name: string
  state: string
  ibge_code: string | null
  sp_municipality_id: string | null
}

export function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
}

export function makeCityKey(name: string, state: string): string {
  return `${state.trim().toUpperCase()}::${normalizeSearchText(name)}`
}

const stateCache = new Map<string, BrMunicipalityOption[]>()

type IbgeMunicipalityResponse = {
  id: number | string
  nome: string
}

async function fetchIbgeMunicipalities(stateCode: string): Promise<BrMunicipalityOption[]> {
  const uf = stateCode.trim().toUpperCase()
  const response = await fetch(
    `https://servicodados.ibge.gov.br/api/v1/localidades/estados/${encodeURIComponent(uf)}/municipios?orderBy=nome`,
  )
  if (!response.ok) {
    throw new Error(`Não foi possível consultar os municípios de ${uf} no IBGE.`)
  }
  const rows = (await response.json()) as IbgeMunicipalityResponse[]
  return rows.map((row) => ({
    key: makeCityKey(row.nome, uf),
    name: row.nome.trim(),
    state: uf,
    ibge_code: String(row.id),
    sp_municipality_id: null,
  }))
}

async function loadStateCatalog(stateCode: string): Promise<BrMunicipalityOption[]> {
  const uf = stateCode.trim().toUpperCase()
  const cached = stateCache.get(uf)
  if (cached) return cached

  let options: BrMunicipalityOption[]
  if (uf === 'SP') {
    const spRows = await listSpMunicipalities()
    options = spRows.map((row) => ({
      key: makeCityKey(row.name, 'SP'),
      name: row.name.trim(),
      state: 'SP',
      ibge_code: row.ibge_code != null ? String(row.ibge_code) : null,
      sp_municipality_id: row.id,
    }))
  } else {
    options = await fetchIbgeMunicipalities(uf)
  }

  stateCache.set(uf, options)
  return options
}

export function filterMunicipalities(
  items: BrMunicipalityOption[],
  search?: string,
  limit = 25,
): BrMunicipalityOption[] {
  const normalized = search ? normalizeSearchText(search) : ''
  if (!normalized) return items.slice(0, limit)

  const startsWith: BrMunicipalityOption[] = []
  const includes: BrMunicipalityOption[] = []

  for (const item of items) {
    const normName = normalizeSearchText(item.name)
    if (normName.startsWith(normalized)) {
      startsWith.push(item)
    } else if (normName.includes(normalized)) {
      includes.push(item)
    }
  }

  return [...startsWith, ...includes].slice(0, limit)
}

export async function listMunicipalitiesByState(
  stateCode: string,
  search?: string,
): Promise<BrMunicipalityOption[]> {
  const catalog = await loadStateCatalog(stateCode)
  return filterMunicipalities(catalog, search, 25)
}

export function getCachedMunicipalityByKey(
  stateCode: string,
  key: string,
): BrMunicipalityOption | null {
  const catalog = stateCache.get(stateCode.trim().toUpperCase())
  if (!catalog) return null
  return catalog.find((item) => item.key === key) ?? null
}

import { supabase } from '@/lib/supabase'
import { makeCityKey, normalizeSearchText } from '@/services/brGeography'
import type { Database } from '@/types/database'
import type { SearchOption } from '@/services/entitySearch'

type City = Database['public']['Tables']['cities']['Row']
type Region = Database['public']['Tables']['regions']['Row']
type Neighborhood = Database['public']['Tables']['neighborhoods']['Row']

export async function listRegions() {
  const { data, error } = await supabase.from('regions').select('*').order('code')
  if (error) throw error
  return data ?? []
}

export async function listCities(regionId?: string) {
  let query = supabase.from('cities').select('*').order('name')
  if (regionId) query = query.eq('region_id', regionId)
  const { data, error } = await query
  if (error) throw error
  return data ?? []
}

export function syncCityRegion(
  cityId: string,
  cities: Pick<City, 'id' | 'region_id'>[],
): { cityId: string; regionId: string } | null {
  const city = cities.find((item) => item.id === cityId)
  if (!city) return null
  return { cityId: city.id, regionId: city.region_id }
}

export async function searchCities(query: string, cities?: City[]): Promise<SearchOption[]> {
  const allCities = cities ?? await listCities()
  const normalizedQuery = normalizeSearchText(query)
  const filtered = normalizedQuery
    ? allCities.filter((city) => {
        const hay = `${normalizeSearchText(city.name)} ${normalizeSearchText(city.state)}`
        return hay.includes(normalizedQuery)
      })
    : allCities

  return filtered.slice(0, 25).map((city) => ({
    id: city.id,
    label: city.name,
    subtitle: city.state,
  }))
}

export async function getCitySearchOption(id: string): Promise<SearchOption | null> {
  const { data, error } = await supabase.from('cities').select('id, name, state').eq('id', id).maybeSingle()
  if (error) throw error
  if (!data) return null
  return { id: data.id, label: data.name, subtitle: data.state }
}

export async function findCityByNameAndState(name: string, state: string) {
  const { data, error } = await supabase
    .from('cities')
    .select('id, name, state, region_id')
    .eq('state', state.trim().toUpperCase())
    .ilike('name', name.trim())
    .limit(1)
    .maybeSingle()
  if (error) throw error
  return data
}

async function listAllNeighborhoods(cityIds?: string[]) {
  const pageSize = 1000
  const rows: Neighborhood[] = []

  for (let from = 0; ; from += pageSize) {
    let query = supabase.from('neighborhoods').select('*').order('id').range(from, from + pageSize - 1)
    if (cityIds) query = query.in('city_id', cityIds)
    const { data, error } = await query
    if (error) throw error
    rows.push(...(data ?? []))
    if (!data || data.length < pageSize) break
  }

  return rows
}

export async function listNeighborhoods(cityId: string) {
  return listAllNeighborhoods([cityId])
}

export type RegionTableRow = Database['public']['Tables']['regions']['Row'] & {
  city_count: number
  neighborhood_count: number
  states: string[]
}

export async function listRegionsWithStats(): Promise<RegionTableRow[]> {
  const regions = await listRegions()
  const cities = await listCities()

  const neighborhoodCountByCity = new Map<string, number>()
  if (cities.length > 0) {
    const data = await listAllNeighborhoods(cities.map((city) => city.id))
    for (const neighborhood of data) {
      neighborhoodCountByCity.set(
        neighborhood.city_id,
        (neighborhoodCountByCity.get(neighborhood.city_id) ?? 0) + 1,
      )
    }
  }

  return regions.map((region) => {
    const regionCities = cities.filter((city) => city.region_id === region.id)
    const neighborhood_count = regionCities.reduce(
      (sum, city) => sum + (neighborhoodCountByCity.get(city.id) ?? 0),
      0,
    )
    const states = [...new Set(regionCities.map((city) => city.state.trim().toUpperCase()))].sort()
    return {
      ...region,
      city_count: regionCities.length,
      neighborhood_count,
      states,
    }
  })
}

export async function listRegionGeography(regionId: string) {
  const cities = await listCities(regionId)
  if (cities.length === 0) {
    return { cities: [] as City[], neighborhoodsByCity: {} as Record<string, Neighborhood[]> }
  }

  const neighborhoods = await listAllNeighborhoods(cities.map((city) => city.id))

  const neighborhoodsByCity: Record<string, Neighborhood[]> = {}
  for (const neighborhood of neighborhoods) {
    if (!neighborhoodsByCity[neighborhood.city_id]) neighborhoodsByCity[neighborhood.city_id] = []
    neighborhoodsByCity[neighborhood.city_id].push(neighborhood)
  }

  return { cities, neighborhoodsByCity }
}

export type SyncRegionCityInput = {
  id?: string | null
  name: string
  state: string
  sp_municipality_id?: string | null
}

function formatCitiesDescription(cities: City[]): string {
  const sorted = [...cities].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
  const hasMultipleStates = new Set(sorted.map((c) => c.state.toUpperCase())).size > 1
  return sorted
    .map((city) => (hasMultipleStates || city.state.toUpperCase() !== 'SP' ? `${city.name}/${city.state.toUpperCase()}` : city.name))
    .join(', ')
}

export async function syncRegionCities(
  regionId: string,
  desiredCities: SyncRegionCityInput[],
) {
  const [existingInRegion, allCities, allRegions] = await Promise.all([
    listCities(regionId),
    listCities(),
    listRegions(),
  ])

  const regionNameById = new Map(allRegions.map((r) => [r.id, `Região ${r.code}`]))
  const existingByKey = new Map(
    existingInRegion.map((city) => [makeCityKey(city.name, city.state), city]),
  )
  const otherRegionByKey = new Map(
    allCities
      .filter((city) => city.region_id !== regionId)
      .map((city) => [makeCityKey(city.name, city.state), city]),
  )

  const dedupedDesired = new Map<string, SyncRegionCityInput>()
  for (const item of desiredCities) {
    const cleanName = item.name.trim()
    const cleanState = item.state.trim().toUpperCase()
    if (!cleanName || cleanState.length !== 2) continue
    const key = makeCityKey(cleanName, cleanState)
    if (!dedupedDesired.has(key)) {
      dedupedDesired.set(key, {
        ...item,
        name: cleanName,
        state: cleanState,
      })
    }
  }

  for (const [key, item] of dedupedDesired) {
    const conflict = otherRegionByKey.get(key)
    if (conflict) {
      const regionLabel = regionNameById.get(conflict.region_id) ?? 'outra região'
      throw new Error(
        `${item.name}/${item.state} já está vinculada à ${regionLabel}. Remova-a de lá antes de mover para esta região.`,
      )
    }
  }

  const toInsert = [...dedupedDesired.entries()]
    .filter(([key]) => !existingByKey.has(key))
    .map(([, item]) => ({
      name: item.name,
      state: item.state,
      region_id: regionId,
      sp_municipality_id: item.sp_municipality_id ?? null,
    }))

  if (toInsert.length > 0) {
    const { error } = await supabase.from('cities').insert(toInsert)
    if (error) throw error
  }

  const toDelete = existingInRegion.filter(
    (city) => !dedupedDesired.has(makeCityKey(city.name, city.state)),
  )
  for (const city of toDelete) {
    const { error } = await supabase.from('cities').delete().eq('id', city.id)
    if (error) {
      if (error.code === '23503') {
        throw new Error(
          `Não é possível remover ${city.name}/${city.state} porque já existem pacientes, endereços ou demandas vinculados a ela.`,
        )
      }
      throw error
    }
  }

  const updatedCities = await listCities(regionId)

  // Mantém a descrição da região em dia (melhor esforço, pois perfis gestão podem não ter UPDATE em regions).
  const description = formatCitiesDescription(updatedCities)
  await supabase
    .from('regions')
    .update({ cities_description: description || null })
    .eq('id', regionId)
    .then(() => undefined, () => undefined)

  return updatedCities
}

export async function syncCityNeighborhoods(
  cityId: string,
  selected: Array<{ id?: string | null; name: string }>,
) {
  const existing = await listNeighborhoods(cityId)
  const selectedCatalogIds = new Set(selected.filter((s) => s.id).map((s) => s.id!))
  const selectedNames = new Set(selected.map((s) => normalizeName(s.name)))

  const existingByCatalog = new Map(
    existing.filter((n) => n.sp_neighborhood_id).map((n) => [n.sp_neighborhood_id!, n]),
  )

  const toInsert = selected.filter((s) => {
    if (s.id && existingByCatalog.has(s.id)) return false
    if (!s.id && existing.some((n) => normalizeName(n.name) === normalizeName(s.name))) return false
    return true
  })
  if (toInsert.length > 0) {
    const { error } = await supabase.from('neighborhoods').insert(
      toInsert.map((s) => ({
        city_id: cityId,
        name: s.name,
        sp_neighborhood_id: s.id ?? null,
      })),
    )
    if (error) throw error
  }

  const toDelete = existing.filter((n) => {
    if (n.sp_neighborhood_id) return !selectedCatalogIds.has(n.sp_neighborhood_id)
    return !selectedNames.has(normalizeName(n.name))
  })

  for (const neighborhood of toDelete) {
    const { error } = await supabase.from('neighborhoods').delete().eq('id', neighborhood.id)
    if (error) throw error
  }

  return listNeighborhoods(cityId)
}

function normalizeName(value: string) {
  return value.trim().toLocaleLowerCase('pt-BR')
}

export type { City, Region }

export const regionsQueryKeys = {
  regions: ['regions'] as const,
  regionsWithStats: ['regions', 'with-stats'] as const,
  allCities: ['cities', 'all'] as const,
  cities: (regionId?: string) => ['cities', regionId ?? 'all'] as const,
  geography: (regionId: string) => ['region_geography', regionId] as const,
  spNeighborhoods: (municipalityId: string) => ['sp_neighborhoods', municipalityId] as const,
}

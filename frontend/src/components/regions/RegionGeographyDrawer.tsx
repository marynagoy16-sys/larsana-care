import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, Loader2, MapPin, Plus, X } from 'lucide-react'
import { toast } from 'sonner'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet'
import { Checkbox } from '@/components/ui/checkbox'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { SearchCombobox } from '@/components/forms/SearchCombobox'
import { FormActions } from '@/components/crud/FormActions'
import { mapSupabaseError } from '@/lib/supabase-errors'
import { cn } from '@/lib/utils'
import {
  BRAZIL_STATES,
  getCachedMunicipalityByKey,
  listMunicipalitiesByState,
  makeCityKey,
  normalizeSearchText,
  type BrMunicipalityOption,
} from '@/services/brGeography'
import { listSpNeighborhoods } from '@/services/spGeography'
import {
  listRegionGeography,
  regionsQueryKeys,
  syncCityNeighborhoods,
  syncRegionCities,
} from '@/services/regions'
import { REGION_DRAWER_SHEET_CLASS } from '@/components/regions/regionDrawerShared'
import type { Database } from '@/types/database'

type Region = Database['public']['Tables']['regions']['Row']

interface RegionGeographyDrawerProps {
  region: Region | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

type RegionCityDraft = {
  key: string
  existingCityId: string | null
  name: string
  state: string
  sp_municipality_id: string | null
}

function NeighborhoodCheckbox({
  id,
  label,
  checked,
  onCheckedChange,
}: {
  id: string
  label: string
  checked: boolean
  onCheckedChange: (checked: boolean) => void
}) {
  return (
    <label
      htmlFor={id}
      className={cn(
        'flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-2 text-sm transition-colors',
        checked ? 'border-primary/25 bg-primary/[0.06]' : 'border-border/60 bg-background hover:bg-muted/30',
      )}
    >
      <Checkbox id={id} checked={checked} onCheckedChange={(v) => onCheckedChange(v === true)} />
      <span className="truncate">{label}</span>
    </label>
  )
}

export function RegionGeographyDrawer({ region, open, onOpenChange }: RegionGeographyDrawerProps) {
  const queryClient = useQueryClient()
  const [selectedState, setSelectedState] = useState('SP')
  const [regionCities, setRegionCities] = useState<RegionCityDraft[]>([])
  const [activeCityKey, setActiveCityKey] = useState('')
  const [selectedCatalogHoodIds, setSelectedCatalogHoodIds] = useState<Record<string, Set<string>>>({})
  const [manualNeighborhoods, setManualNeighborhoods] = useState<Record<string, string[]>>({})
  const [dirtyNeighborhoodCityKeys, setDirtyNeighborhoodCityKeys] = useState<Set<string>>(new Set())
  const [manualCityOpen, setManualCityOpen] = useState(false)
  const [manualCityName, setManualCityName] = useState('')
  const [manualHoodInput, setManualHoodInput] = useState('')
  const [saving, setSaving] = useState(false)
  const selectionDirtyRef = useRef(false)
  const lastSearchOptionsRef = useRef<Map<string, BrMunicipalityOption>>(new Map())

  const regionId = region?.id ?? ''

  const { data: geography, isLoading: loadingGeography } = useQuery({
    queryKey: regionsQueryKeys.geography(regionId),
    queryFn: () => listRegionGeography(regionId),
    enabled: open && !!regionId,
  })

  const activeCity = useMemo(
    () => regionCities.find((city) => city.key === activeCityKey) ?? null,
    [regionCities, activeCityKey],
  )

  const activeSpMunicipalityId = activeCity?.sp_municipality_id ?? ''

  const { data: activeCatalogNeighborhoods = [], isLoading: loadingNeighborhoods } = useQuery({
    queryKey: regionsQueryKeys.spNeighborhoods(activeSpMunicipalityId),
    queryFn: () => listSpNeighborhoods(activeSpMunicipalityId),
    enabled: open && !!activeSpMunicipalityId,
  })

  const searchCities = useCallback(
    async (query: string) => {
      try {
        const results = await listMunicipalitiesByState(selectedState, query)
        const nextMap = new Map(lastSearchOptionsRef.current)
        for (const item of results) {
          nextMap.set(item.key, item)
        }
        lastSearchOptionsRef.current = nextMap

        return results.map((m) => ({
          id: m.key,
          label: `${m.name} (${m.state})`,
          subtitle: m.ibge_code ? `IBGE ${m.ibge_code}` : m.state,
        }))
      } catch (error) {
        toast.error(
          error instanceof Error
            ? error.message
            : 'Não foi possível buscar municípios. Use "Adicionar cidade manualmente".',
        )
        return []
      }
    },
    [selectedState],
  )

  useEffect(() => {
    if (!open) {
      selectionDirtyRef.current = false
      setSelectedState('SP')
      setRegionCities([])
      setActiveCityKey('')
      setSelectedCatalogHoodIds({})
      setManualNeighborhoods({})
      setDirtyNeighborhoodCityKeys(new Set())
      setManualCityOpen(false)
      setManualCityName('')
      setManualHoodInput('')
      return
    }
    if (!geography || selectionDirtyRef.current) return

    const drafts: RegionCityDraft[] = geography.cities.map((city) => ({
      key: makeCityKey(city.name, city.state),
      existingCityId: city.id,
      name: city.name,
      state: city.state.trim().toUpperCase(),
      sp_municipality_id: city.sp_municipality_id ?? null,
    }))

    setRegionCities(drafts)
    setActiveCityKey((current) =>
      current && drafts.some((c) => c.key === current) ? current : drafts[0]?.key ?? '',
    )

    const catalogState: Record<string, Set<string>> = {}
    const manualState: Record<string, string[]> = {}
    for (const city of geography.cities) {
      const key = makeCityKey(city.name, city.state)
      const hoods = geography.neighborhoodsByCity[city.id] ?? []
      catalogState[key] = new Set(
        hoods.map((n) => n.sp_neighborhood_id).filter(Boolean) as string[],
      )
      manualState[key] = hoods
        .filter((n) => !n.sp_neighborhood_id)
        .map((n) => n.name)
        .sort((a, b) => a.localeCompare(b, 'pt-BR'))
    }
    setSelectedCatalogHoodIds(catalogState)
    setManualNeighborhoods(manualState)
    setDirtyNeighborhoodCityKeys(new Set())
  }, [geography, open])

  const markNeighborhoodDirty = (cityKey: string) => {
    selectionDirtyRef.current = true
    setDirtyNeighborhoodCityKeys((current) => new Set([...current, cityKey]))
  }

  const addCityDraft = (draft: RegionCityDraft) => {
    selectionDirtyRef.current = true
    setRegionCities((current) => {
      if (current.some((c) => c.key === draft.key)) return current
      return [...current, draft].sort((a, b) =>
        `${a.name} ${a.state}`.localeCompare(`${b.name} ${b.state}`, 'pt-BR'),
      )
    })
    setActiveCityKey(draft.key)
  }

  const handleSelectMunicipalityKey = (cityKey: string) => {
    if (!cityKey) return
    const option =
      lastSearchOptionsRef.current.get(cityKey)
      ?? getCachedMunicipalityByKey(selectedState, cityKey)
    if (!option) return

    addCityDraft({
      key: option.key,
      existingCityId: null,
      name: option.name,
      state: option.state,
      sp_municipality_id: option.sp_municipality_id,
    })
  }

  const handleAddManualCity = () => {
    const cleanName = manualCityName.trim()
    if (cleanName.length < 2) {
      toast.error('Informe o nome da cidade.')
      return
    }
    const key = makeCityKey(cleanName, selectedState)
    addCityDraft({
      key,
      existingCityId: null,
      name: cleanName,
      state: selectedState,
      sp_municipality_id: null,
    })
    setManualCityName('')
    setManualCityOpen(false)
  }

  const removeCityFromRegion = (cityKey: string) => {
    selectionDirtyRef.current = true
    setRegionCities((current) => {
      const remaining = current.filter((c) => c.key !== cityKey)
      if (activeCityKey === cityKey) {
        setActiveCityKey(remaining[0]?.key ?? '')
      }
      return remaining
    })
    setSelectedCatalogHoodIds((current) => {
      const copy = { ...current }
      delete copy[cityKey]
      return copy
    })
    setManualNeighborhoods((current) => {
      const copy = { ...current }
      delete copy[cityKey]
      return copy
    })
    setDirtyNeighborhoodCityKeys((current) => {
      const next = new Set(current)
      next.delete(cityKey)
      return next
    })
  }

  const toggleCatalogNeighborhood = (cityKey: string, neighborhoodId: string, checked: boolean) => {
    markNeighborhoodDirty(cityKey)
    setSelectedCatalogHoodIds((current) => {
      const next = { ...current }
      const set = new Set(next[cityKey] ?? [])
      if (checked) set.add(neighborhoodId)
      else set.delete(neighborhoodId)
      next[cityKey] = set
      return next
    })
  }

  const selectAllCatalogNeighborhoods = () => {
    if (!activeCityKey) return
    markNeighborhoodDirty(activeCityKey)
    setSelectedCatalogHoodIds((current) => ({
      ...current,
      [activeCityKey]: new Set(activeCatalogNeighborhoods.map((n) => n.id)),
    }))
  }

  const handleAddManualNeighborhood = () => {
    if (!activeCityKey) return
    const clean = manualHoodInput.trim()
    if (!clean) return
    const normalized = normalizeSearchText(clean)
    const existingList = manualNeighborhoods[activeCityKey] ?? []
    if (existingList.some((item) => normalizeSearchText(item) === normalized)) {
      setManualHoodInput('')
      return
    }
    markNeighborhoodDirty(activeCityKey)
    setManualNeighborhoods((current) => ({
      ...current,
      [activeCityKey]: [...(current[activeCityKey] ?? []), clean].sort((a, b) =>
        a.localeCompare(b, 'pt-BR'),
      ),
    }))
    setManualHoodInput('')
  }

  const removeManualNeighborhood = (cityKey: string, name: string) => {
    markNeighborhoodDirty(cityKey)
    setManualNeighborhoods((current) => ({
      ...current,
      [cityKey]: (current[cityKey] ?? []).filter((item) => item !== name),
    }))
  }

  const handleSave = async () => {
    if (!region) return
    setSaving(true)
    try {
      const updatedCities = await syncRegionCities(
        region.id,
        regionCities.map((city) => ({
          id: city.existingCityId,
          name: city.name,
          state: city.state,
          sp_municipality_id: city.sp_municipality_id,
        })),
      )

      for (const city of updatedCities) {
        const key = makeCityKey(city.name, city.state)
        if (!dirtyNeighborhoodCityKeys.has(key)) continue

        const selectedItems: Array<{ id?: string | null; name: string }> = []

        if (city.sp_municipality_id) {
          const catalogSelectedIds = selectedCatalogHoodIds[key] ?? new Set()
          if (catalogSelectedIds.size > 0) {
            const catalog = await listSpNeighborhoods(city.sp_municipality_id)
            for (const hood of catalog) {
              if (catalogSelectedIds.has(hood.id)) {
                selectedItems.push({ id: hood.id, name: hood.name })
              }
            }
          }
        }

        for (const manualName of manualNeighborhoods[key] ?? []) {
          selectedItems.push({ id: null, name: manualName })
        }

        await syncCityNeighborhoods(city.id, selectedItems)
      }

      await queryClient.invalidateQueries({ queryKey: regionsQueryKeys.geography(region.id) })
      await queryClient.invalidateQueries({ queryKey: regionsQueryKeys.cities(region.id) })
      await queryClient.invalidateQueries({ queryKey: regionsQueryKeys.cities() })
      await queryClient.invalidateQueries({ queryKey: regionsQueryKeys.regionsWithStats })
      await queryClient.invalidateQueries({ queryKey: regionsQueryKeys.allCities })
      toast.success('Região atualizada')
      onOpenChange(false)
    } catch (error) {
      toast.error(mapSupabaseError(error instanceof Error ? error : null))
    } finally {
      setSaving(false)
    }
  }

  const selectedCatalogCount = selectedCatalogHoodIds[activeCityKey]?.size ?? 0
  const activeManualHoods = manualNeighborhoods[activeCityKey] ?? []

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className={REGION_DRAWER_SHEET_CLASS}>
        <SheetTitle className="sr-only">
          {region ? `Configurar Região ${region.code}` : 'Configurar região'}
        </SheetTitle>
        <SheetDescription className="sr-only">
          Selecione cidades de qualquer estado do Brasil e configure bairros desta região operacional.
        </SheetDescription>

        {!region ? null : loadingGeography ? (
          <div className="space-y-4 p-5">
            <Skeleton className="h-8 w-56" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-64 w-full rounded-2xl" />
          </div>
        ) : (
          <div className="flex h-full min-h-0 flex-col">
            <div className="shrink-0 border-b border-border px-5 pb-4 pt-5">
              <div className="flex items-start gap-3">
                <button
                  type="button"
                  onClick={() => onOpenChange(false)}
                  className="mt-1 rounded-full p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                  aria-label="Fechar"
                >
                  <X size={18} />
                </button>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <div className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                      <MapPin size={16} />
                    </div>
                    <div>
                      <h2 className="font-display text-lg font-bold">Região {region.code}</h2>
                      <p className="text-xs text-muted-foreground">{region.name}</p>
                    </div>
                    <Badge variant="outline" className="ml-auto">
                      {regionCities.length} cidade{regionCities.length === 1 ? '' : 's'}
                    </Badge>
                  </div>
                </div>
              </div>

              <div className="mt-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-medium text-muted-foreground">
                    Adicionar cidade (qualquer estado do Brasil)
                  </p>
                  <button
                    type="button"
                    className="text-xs font-medium text-primary hover:underline cursor-pointer"
                    onClick={() => setManualCityOpen((v) => !v)}
                  >
                    {manualCityOpen ? 'Voltar à busca IBGE' : '+ Digitar cidade manualmente'}
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-[11rem_1fr]">
                  <Select value={selectedState} onValueChange={setSelectedState}>
                    <SelectTrigger aria-label="Estado (UF)">
                      <SelectValue placeholder="UF" />
                    </SelectTrigger>
                    <SelectContent className="max-h-72">
                      {BRAZIL_STATES.map((uf) => (
                        <SelectItem key={uf.code} value={uf.code}>
                          {uf.code} — {uf.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  {manualCityOpen ? (
                    <div className="flex gap-2">
                      <Input
                        value={manualCityName}
                        onChange={(e) => setManualCityName(e.target.value)}
                        placeholder={`Nome da cidade em ${selectedState}...`}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault()
                            handleAddManualCity()
                          }
                        }}
                      />
                      <Button type="button" onClick={handleAddManualCity} className="shrink-0">
                        <Plus className="mr-1 size-4" />
                        Adicionar
                      </Button>
                    </div>
                  ) : (
                    <SearchCombobox
                      key={selectedState}
                      value=""
                      onValueChange={handleSelectMunicipalityKey}
                      onSearch={searchCities}
                      placeholder={`Buscar município de ${selectedState}...`}
                      emptyMessage={`Nenhum município encontrado em ${selectedState}`}
                    />
                  )}
                </div>
              </div>

              {regionCities.length > 0 ? (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {regionCities.map((city) => (
                    <Badge
                      key={city.key}
                      variant={city.key === activeCityKey ? 'default' : 'secondary'}
                      className="cursor-pointer gap-1 pr-1"
                      onClick={() => setActiveCityKey(city.key)}
                    >
                      <span>
                        {city.name} · {city.state}
                      </span>
                      <button
                        type="button"
                        className="rounded-full p-0.5 hover:bg-background/20"
                        aria-label={`Remover ${city.name}`}
                        onClick={(e) => {
                          e.stopPropagation()
                          removeCityFromRegion(city.key)
                        }}
                      >
                        <X className="size-3" />
                      </button>
                    </Badge>
                  ))}
                </div>
              ) : null}
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 scrollbar-subtle">
              {regionCities.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Nenhuma cidade nesta região. Escolha o estado (UF) e busque acima para adicionar.
                </p>
              ) : (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <p className="text-xs font-medium text-muted-foreground">
                      Cidade selecionada para configurar bairros
                    </p>
                    <Select value={activeCityKey} onValueChange={setActiveCityKey}>
                      <SelectTrigger>
                        <SelectValue placeholder="Selecione uma cidade" />
                      </SelectTrigger>
                      <SelectContent>
                        {regionCities.map((city) => (
                          <SelectItem key={city.key} value={city.key}>
                            {city.name} — {city.state}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {activeCity ? (
                    <section className="rounded-2xl border border-border bg-card p-4 shadow-sm space-y-4">
                      <div className="flex items-center justify-between gap-3 border-b border-border/60 pb-3">
                        <div>
                          <h3 className="font-semibold">
                            {activeCity.name} · {activeCity.state}
                          </h3>
                          <p className="text-xs text-muted-foreground">
                            {activeCatalogNeighborhoods.length > 0
                              ? `${selectedCatalogCount} de ${activeCatalogNeighborhoods.length} bairro(s) do catálogo`
                              : `${activeManualHoods.length} bairro(s) cadastrado(s) manualmente`}
                          </p>
                        </div>
                        {activeCatalogNeighborhoods.length > 0 ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-7 text-xs"
                            onClick={selectAllCatalogNeighborhoods}
                          >
                            Selecionar todos
                          </Button>
                        ) : null}
                      </div>

                      {activeSpMunicipalityId ? (
                        loadingNeighborhoods ? (
                          <div className="flex items-center gap-2 text-sm text-muted-foreground">
                            <Loader2 className="size-4 animate-spin" />
                            Carregando bairros...
                          </div>
                        ) : activeCatalogNeighborhoods.length > 0 ? (
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                            {activeCatalogNeighborhoods.map((hood) => (
                              <NeighborhoodCheckbox
                                key={hood.id}
                                id={`hood-${hood.id}`}
                                label={hood.name}
                                checked={selectedCatalogHoodIds[activeCityKey]?.has(hood.id) ?? false}
                                onCheckedChange={(checked) =>
                                  toggleCatalogNeighborhood(activeCityKey, hood.id, checked)
                                }
                              />
                            ))}
                          </div>
                        ) : (
                          <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200/80 bg-emerald-50/60 p-3 text-xs text-emerald-950 dark:border-emerald-900/50 dark:bg-emerald-950/20 dark:text-emerald-200">
                            <CheckCircle2 className="size-4 shrink-0 mt-0.5 text-emerald-600" />
                            <p>
                              Atendimento liberado para toda a cidade de{' '}
                              <strong>
                                {activeCity.name}/{activeCity.state}
                              </strong>
                              . O cadastro de bairros é opcional e não bloqueia novos pacientes.
                            </p>
                          </div>
                        )
                      ) : (
                        <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200/80 bg-emerald-50/60 p-3 text-xs text-emerald-950 dark:border-emerald-900/50 dark:bg-emerald-950/20 dark:text-emerald-200">
                          <CheckCircle2 className="size-4 shrink-0 mt-0.5 text-emerald-600" />
                          <p>
                            Ao salvar, toda a cidade de{' '}
                            <strong>
                              {activeCity.name}/{activeCity.state}
                            </strong>{' '}
                            já fica liberada para pacientes e demandas (sem cair na tela &ldquo;Estamos
                            chegando&rdquo;). Se desejar, você pode listar bairros abaixo opcionalmente.
                          </p>
                        </div>
                      )}

                      <div className="space-y-2 border-t border-border/60 pt-3">
                        <p className="text-xs font-medium text-muted-foreground">
                          Adicionar bairro manualmente (opcional)
                        </p>
                        <div className="flex gap-2">
                          <Input
                            value={manualHoodInput}
                            onChange={(e) => setManualHoodInput(e.target.value)}
                            placeholder="Ex.: Aldeota, Meireles..."
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault()
                                handleAddManualNeighborhood()
                              }
                            }}
                          />
                          <Button
                            type="button"
                            variant="outline"
                            onClick={handleAddManualNeighborhood}
                            className="shrink-0"
                          >
                            <Plus className="mr-1 size-4" />
                            Incluir
                          </Button>
                        </div>

                        {activeManualHoods.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {activeManualHoods.map((hoodName) => (
                              <Badge key={hoodName} variant="secondary" className="gap-1 pr-1">
                                <span>{hoodName}</span>
                                <button
                                  type="button"
                                  className="rounded-full p-0.5 hover:bg-background/20"
                                  aria-label={`Remover bairro ${hoodName}`}
                                  onClick={() => removeManualNeighborhood(activeCityKey, hoodName)}
                                >
                                  <X className="size-3" />
                                </button>
                              </Badge>
                            ))}
                          </div>
                        ) : null}
                      </div>
                    </section>
                  ) : null}
                </div>
              )}
            </div>

            <div className="shrink-0 border-t border-border px-5 py-4">
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  void handleSave()
                }}
              >
                <FormActions
                  onCancel={() => onOpenChange(false)}
                  isSubmitting={saving}
                  submitLabel="Salvar região"
                />
              </form>
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  )
}

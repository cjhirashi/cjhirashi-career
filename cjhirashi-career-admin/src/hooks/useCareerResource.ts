import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { careerApi, ListParams } from '@/api/career'
import { CareerEntity, SearchOverview, WeeklySearchMetrics } from '@/types/career'
import type { PlanSummary, WeekReport } from '@/types/searchPlan'

/**
 * Generic React Query wrapper around `careerApi` for a single career-domain
 * resource (e.g. "projects", "vacancies"). Used by `CareerResourceView` so
 * every resource shares the same fetching/caching/mutation behaviour instead
 * of hand-rolling a hook per module.
 */
export const careerQueryKey = (resource: string, extra?: unknown) =>
  extra === undefined ? (['career', resource] as const) : (['career', resource, extra] as const)

export function useCareerList<T = CareerEntity>(resource: string, params: ListParams = {}, enabled = true) {
  const { skip = 0, limit = 20, sortBy, sortDir, search, filters } = params
  return useQuery({
    queryKey: careerQueryKey(resource, { skip, limit, sortBy, sortDir, search, filters }),
    queryFn: () => careerApi.list<T>(resource, { skip, limit, sortBy, sortDir, search, filters }),
    enabled,
  })
}

export function useCareerCount(resource: string, params: Pick<ListParams, 'search' | 'filters'> = {}, enabled = true) {
  const { search, filters } = params
  return useQuery({
    queryKey: careerQueryKey(resource, { count: true, search, filters }),
    queryFn: () => careerApi.count(resource, { search, filters }),
    enabled,
  })
}

// Partes de un plan de búsqueda: al guardarlas cambian sus reportes calculados.
const PLAN_PART_RESOURCES = new Set([
  'plan-goals',
  'plan-channels',
  'plan-blocks',
  'plan-block-logs',
  'plan-companies',
  'follow-ups',
])

// Al escribir un registro de la búsqueda cambian los reportes del plan y los
// recursos que la API refleja (etapa de la vacante, estado del contacto).
const SEARCH_MIRRORS: Record<string, string[]> = {
  vacancies: [],
  applications: ['vacancies'],
  'networking-contacts': [],
  'contact-interactions': ['networking-contacts'],
  interviews: [],
}

const PORTAL_CONFIG_RESOURCES = new Set(['portal-goals', 'portal-funnels', 'portal-annotations'])

export function useCareerMutations<T = CareerEntity>(resource: string) {
  const queryClient = useQueryClient()

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: careerQueryKey(resource), exact: false })
    // Saving a project can find-or-create `competencies` rows (see
    // CareerRepository._resolve_competency_ids) - refresh the fk-multi-select
    // options cache so a newly typed technology shows up as a normal option
    // right away instead of waiting out useFkOptions's staleTime.
    if (resource === 'projects') {
      queryClient.invalidateQueries({ queryKey: ['fk-options', 'career', 'competencies'] })
    }
    if (PLAN_PART_RESOURCES.has(resource)) {
      queryClient.invalidateQueries({ queryKey: careerQueryKey('search-plans') })
    }
    const mirrors = SEARCH_MIRRORS[resource]
    if (mirrors) {
      for (const key of ['search-plans', ...mirrors]) {
        queryClient.invalidateQueries({ queryKey: careerQueryKey(key) })
      }
      queryClient.invalidateQueries({ queryKey: ['fk-options', 'career', resource] })
    }
    // Metas, embudos y anotaciones cambian lo que muestra el tablero de métricas; sin esto
    // se vería la versión anterior hasta que caduque la caché (5 min) o llegue el refresco.
    if (PORTAL_CONFIG_RESOURCES.has(resource)) {
      queryClient.invalidateQueries({
        predicate: (query) => query.queryKey[0] === 'career' && String(query.queryKey[1]).startsWith('portal-analytics-'),
      })
    }
  }

  const createMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) => careerApi.create<T>(resource, payload),
    onSuccess: invalidate,
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Record<string, unknown> }) =>
      careerApi.update<T>(resource, id, payload),
    onSuccess: invalidate,
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => careerApi.remove(resource, id),
    onSuccess: invalidate,
  })

  return { createMutation, updateMutation, deleteMutation }
}

/**
 * Weekly search-activity metrics (`GET /career/metrics/weekly`), backed by a
 * read-only SQL view - no mutations here, just a query.
 */
export function useWeeklyMetrics(limit = 12) {
  return useQuery<WeeklySearchMetrics[]>({
    queryKey: careerQueryKey('metrics-weekly', { limit }),
    queryFn: () => careerApi.weeklyMetrics(limit),
  })
}

/**
 * Aggregated snapshot across the 12 Operativa de Búsqueda tables
 * (`GET /career/metrics/search-overview`) - powers the search-strategy
 * dashboard's charts. Computed live server-side, no mutations here.
 */
export function useSearchOverview() {
  return useQuery<SearchOverview>({
    queryKey: careerQueryKey('metrics-search-overview'),
    queryFn: () => careerApi.searchOverview(),
  })
}


export function usePlanSummary(planId: string) {
  return useQuery<PlanSummary>({
    queryKey: careerQueryKey('search-plans', { summary: planId }),
    queryFn: () => careerApi.planSummary(planId),
    staleTime: 0,
    retry: false,
  })
}

/** Todos los registros de un recurso (la API entrega 100 por página). */
export function useCareerAll<T = CareerEntity>(resource: string, enabled = true) {
  return useQuery({
    queryKey: careerQueryKey(resource, { all: true }),
    queryFn: async () => {
      const rows: T[] = []
      for (;;) {
        const page = await careerApi.list<T>(resource, { skip: rows.length, limit: 100 })
        rows.push(...page)
        if (page.length < 100) return rows
      }
    },
    enabled,
  })
}

export function useCloseWeek(planId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ start, payload }: { start: string; payload: Record<string, unknown> }) =>
      careerApi.closeWeek(planId, start, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: careerQueryKey('search-plans') })
      queryClient.invalidateQueries({ queryKey: careerQueryKey('plan-weeks') })
    },
  })
}

export function usePlanWeek(planId: string, start?: string) {
  return useQuery<WeekReport>({
    queryKey: careerQueryKey('search-plans', { week: planId, start }),
    queryFn: () => careerApi.planWeek(planId, start),
    staleTime: 0,
    // Sin plan activo la API responde 404: no es algo que reintentar.
    retry: false,
  })
}

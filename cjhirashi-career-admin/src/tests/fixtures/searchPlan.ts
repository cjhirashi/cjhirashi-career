import type { PlanSummary, WeekReport } from '@/types/searchPlan'

/** Datos simulados de un plan de cuatro semanas. */
export const planHeader = {
  id: 'spl-9',
  name: 'AI Solutions Architect',
  plan_status: 'in_progress',
  period_start: '2026-12-29',
  period_end: '2027-01-25',
  min_fit: 60,
  weekly_capacity_hours: 18,
}

const METRICS: [string, number, 'week' | 'period'][] = [
  ['vacancies_reviewed', 15, 'week'],
  ['applications', 4, 'week'],
  ['contacts_identified', 8, 'week'],
  ['messages_sent', 6, 'week'],
  ['companies_researched', 7, 'period'],
]

const figures = (actual: number | null, factor = 1) =>
  Object.fromEntries(
    METRICS.map(([metric, target, scope]) => [
      metric,
      { target: scope === 'week' ? target * factor : target, actual, scope },
    ]),
  )

export const planSummary: PlanSummary = {
  plan: planHeader,
  weeks: ['2026-12-28', '2027-01-04', '2027-01-11', '2027-01-18'].map((start, i) => ({
    start,
    end: start,
    status: i === 0 ? 'current' : 'future',
    figures: figures(i === 0 ? 2 : null),
    closed: false,
    completion_percentage: i === 0 ? 40 : null,
  })),
  figures_total: figures(2, 4),
  totals: { interviews: 1 },
  by_channel: {},
}

export const weekReport: WeekReport = {
  plan: planHeader,
  week: { start: '2026-12-28', end: '2027-01-03' },
  goals: METRICS.map(([metric, target, scope], i) => ({ goal_id: `plg-${i}`, metric, scope, target, actual: 3, ids: [] })),
  agenda: [],
  hours: { logged: 0, planned: 0 },
  applications_not_counted: [],
  drafts: [],
  warnings: [],
}

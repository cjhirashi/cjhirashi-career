/** Contrato del plan de búsqueda (API spec 015): todo llega calculado. */
export interface PlanHeader {
  id: string
  name: string | null
  plan_status: string | null
  period_start: string | null
  period_end: string | null
  min_fit: number
  weekly_capacity_hours: number | null
}

export interface Figure {
  target: number | null
  /** null en las semanas que aún no empiezan. */
  actual: number | null
  scope: 'week' | 'period' | null
}

export interface SummaryWeek {
  start: string
  end: string
  status: 'past' | 'current' | 'future'
  figures: Record<string, Figure>
}

export interface PlanSummary {
  plan: PlanHeader
  weeks: SummaryWeek[]
  figures_total: Record<string, Figure>
  totals: Record<string, number>
}

export interface GoalResult {
  goal_id: string
  metric: string
  scope: 'week' | 'period'
  target: number
  actual: number
}

export interface AgendaBlock {
  block_id: string
  start: string
  end: string
  activity: string
  is_blocked: boolean
  log_id: string | null
}

export interface AgendaDay {
  date: string
  weekday: number
  blocks: AgendaBlock[]
}

export interface WeekReport {
  plan: PlanHeader
  week: { start: string; end: string }
  goals: GoalResult[]
  agenda: AgendaDay[]
  hours: { logged: number; planned: number }
}

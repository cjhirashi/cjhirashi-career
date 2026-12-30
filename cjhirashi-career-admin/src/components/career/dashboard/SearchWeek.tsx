import React from 'react'
import { AxiosError } from 'axios'
import { ChevronLeft, ChevronRight, Flag, Clock, Percent, Bell } from 'lucide-react'
import { SectionCard } from '@/components/career/MetricsCharts'
import { openFollowUps } from '@/components/career/plan/FollowUpsCard'
import { IconAction } from '@/components/career/plan/PlanPieces'
import { METRIC_LABELS, addDays, mondayOfDay, shortDate, todayCdmx } from '@/components/career/plan/planFormat'
import { useCareerCount, useCareerList, usePlanWeek, useWeeklyMetrics } from '@/hooks/useCareerResource'
import type { CareerEntity } from '@/types/career'
import type { WeekReport } from '@/types/searchPlan'
import { getErrorMessage } from '@/utils/errors'
import { DataGap } from './DataGap'
import { GradientBar, GRADIENTS } from './DashboardCharts'

const GOAL_GRADIENTS = [GRADIENTS.indigoCian, GRADIENTS.cianVioleta, GRADIENTS.violetaRosa]
const goalLabel = (metric: string, minFit: number): string =>
  metric === 'applications' ? `Postulaciones con fit ${minFit} o más` : METRIC_LABELS[metric]

/** Semana elegida en el dashboard: del plan activo, nunca posterior a la actual. */
export function useDashboardWeek() {
  const current = mondayOfDay(todayCdmx())
  const [start, setStart] = React.useState(current)
  const query = usePlanWeek('active', start)
  const first = query.data?.plan.period_start
  return {
    start,
    end: query.data?.week.end ?? addDays(start, 6),
    report: query.data,
    isLoading: query.isLoading,
    noPlan: query.error instanceof AxiosError && query.error.response?.status === 404,
    error: query.isError ? getErrorMessage(query.error) : null,
    previous: first && start > mondayOfDay(first) ? () => setStart(addDays(start, -7)) : undefined,
    next: start < current ? () => setStart(addDays(start, 7)) : undefined,
  }
}
export type DashboardWeek = ReturnType<typeof useDashboardWeek>

export const WeekSelector: React.FC<{ week: DashboardWeek }> = ({ week }) => (
  <div className="flex items-center gap-1 -ml-3">
    <IconAction label="Semana anterior" icon={ChevronLeft} disabled={!week.previous} onClick={week.previous} />
    <p className="text-text text-sm font-medium tabular-nums">
      Semana del {shortDate(week.start)} al {shortDate(week.end)}
    </p>
    <IconAction label="Semana siguiente" icon={ChevronRight} disabled={!week.next} onClick={week.next} />
  </div>
)

/** Lo que muestran las tarjetas de la semana mientras no hay un reporte. */
const WeekState: React.FC<{ week: DashboardWeek; children: (report: WeekReport) => React.ReactNode }> = ({
  week,
  children,
}) => {
  if (week.report) return <>{children(week.report)}</>
  if (week.noPlan) return <DataGap state="Sin plan activo" reason="Ningún plan de búsqueda está en curso." />
  if (week.error) return <p className="text-red-600 dark:text-red-400 text-sm">{week.error}</p>
  return <p className="text-text-secondary text-sm">Calculando...</p>
}

export const WeekGoalsCard: React.FC<{ week: DashboardWeek }> = ({ week }) => (
  <SectionCard title="Semana contra meta" subtitle="Cada barra se llena al llegar a la meta de la semana." icon={Flag}>
    <WeekState week={week}>
      {(report) => {
        const goals = report.goals.filter((goal) => goal.scope === 'week')
        if (goals.length === 0) return <DataGap state="Sin dato" reason="El plan activo no tiene metas semanales." />
        return (
          <ul className="space-y-3">
            {goals.map((goal, i) => (
              <li key={goal.goal_id}>
                <div className="flex items-center justify-between gap-2 text-sm mb-1">
                  <span className="text-text-secondary min-w-0 break-words">{goalLabel(goal.metric, report.plan.min_fit)}</span>
                  <span className="text-text font-semibold tabular-nums whitespace-nowrap">
                    {goal.actual} / {goal.target}
                  </span>
                </div>
                <GradientBar ratio={goal.actual / goal.target} gradient={GOAL_GRADIENTS[i % GOAL_GRADIENTS.length]} />
              </li>
            ))}
          </ul>
        )
      }}
    </WeekState>
  </SectionCard>
)

export const WeekHoursCard: React.FC<{ week: DashboardWeek }> = ({ week }) => {
  const capacity = week.report?.plan.weekly_capacity_hours
  return (
    <SectionCard
      title="Horas de la semana"
      subtitle={capacity ? `Tiempo registrado frente a las ${capacity} h del plan.` : 'Tiempo registrado en la semana.'}
      icon={Clock}
    >
      <WeekState week={week}>
        {({ hours }) => {
          if (hours.logged === 0) {
            return (
              <DataGap
                state="Sin registros"
                reason={
                  hours.planned === 0
                    ? 'El plan todavía no tiene bloques en la agenda.'
                    : 'Aún no hay bloques marcados con «Hecho» en esta semana.'
                }
              />
            )
          }
          const goal = capacity ?? hours.planned
          return (
            <div>
              <p className="text-3xl font-bold text-text tabular-nums mb-2">
                {hours.logged} h<span className="text-base font-normal text-text-secondary"> de {goal} h</span>
              </p>
              <GradientBar ratio={goal ? hours.logged / goal : 0} />
            </div>
          )
        }}
      </WeekState>
    </SectionCard>
  )
}

/** Solo respuestas de personas: la vista semanal ya no cuenta acuses automáticos. */
export const ResponseRateCard: React.FC = () => {
  // Sin mensajes clasificados no se puede distinguir un acuse de una persona.
  const classified = useCareerCount('application-interactions', {
    filters: { kind: ['submission', 'auto_ack', 'human_reply', 'rejection'] },
  })
  const weekly = useWeeklyMetrics(104)
  const sent = (weekly.data ?? []).reduce((total, row) => total + row.applications_sent, 0)
  const answered = (weekly.data ?? []).reduce((total, row) => total + row.responses_received, 0)
  const rate = sent > 0 ? Math.round((answered / sent) * 1000) / 10 : 0
  const loading = classified.isLoading || weekly.isLoading
  const error = classified.error ?? weekly.error

  return (
    <SectionCard
      title="Tasa de respuesta"
      subtitle="Respuestas de personas por postulación. Un acuse automático no cuenta."
      icon={Percent}
    >
      {loading ? (
        <p className="text-text-secondary text-sm">Calculando...</p>
      ) : error ? (
        <p className="text-red-600 dark:text-red-400 text-sm">{getErrorMessage(error)}</p>
      ) : !classified.data || sent === 0 ? (
        <DataGap
          state="Sin dato"
          reason={
            sent === 0
              ? 'Aún no hay postulaciones registradas.'
              : 'Los mensajes de las postulaciones todavía no distinguen acuses de respuestas de personas.'
          }
        />
      ) : (
        <div>
          <p className="text-3xl font-bold text-text tabular-nums mb-1">{rate}%</p>
          <p className="text-text-secondary text-xs mb-2">
            {answered} de {sent} postulaciones con respuesta de una persona o entrevista
          </p>
          <GradientBar ratio={rate / 100} gradient={GRADIENTS.cianVioleta} />
        </div>
      )}
    </SectionCard>
  )
}

export const OverdueFollowUpsCard: React.FC = () => {
  const { data, isLoading, error } = useCareerList<CareerEntity>('follow-ups', {
    limit: 100,
    sortBy: 'due_on',
    sortDir: 'desc',
  })
  const today = todayCdmx()
  const overdue = openFollowUps(data ?? []).filter((item) => String(item.due_on) < today)
  return (
    <SectionCard title="Seguimientos vencidos" subtitle="Pendientes cuya fecha ya pasó sin cerrarse." icon={Bell}>
      {isLoading ? (
        <p className="text-text-secondary text-sm">Calculando...</p>
      ) : error ? (
        <p className="text-red-600 dark:text-red-400 text-sm">{getErrorMessage(error)}</p>
      ) : !data || data.length === 0 ? (
        <DataGap state="Sin registros" reason="Aún no hay seguimientos registrados." />
      ) : (
        <div>
          <p className="text-3xl font-bold text-text tabular-nums">{overdue.length}</p>
          <ul className="mt-2 space-y-1">
            {overdue.slice(0, 5).map((item) => (
              <li key={item.id} className="flex justify-between gap-2 text-sm">
                <span className="text-text min-w-0 break-words">{String(item.action)}</span>
                <span className="text-amber-700 dark:text-amber-400 whitespace-nowrap">{shortDate(String(item.due_on))}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </SectionCard>
  )
}

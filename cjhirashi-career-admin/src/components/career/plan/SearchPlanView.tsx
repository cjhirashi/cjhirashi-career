import React, { useState } from 'react'
import { ArrowLeft, Check, Pencil } from 'lucide-react'
import type { RecordPageProps } from '@/components/career/CareerResourceView'
import { GradientBar } from '@/components/career/dashboard/DashboardCharts'
import { LoadingSpinner } from '@/components/LoadingSpinner'
import { useCareerList, usePlanSummary, usePlanWeek } from '@/hooks/useCareerResource'
import { useFkOptions } from '@/hooks/useFkOptions'
import type { CareerEntity } from '@/types/career'
import { getErrorMessage } from '@/utils/errors'
import { AgendaCard } from './AgendaCard'
import { FollowUpsCard } from './FollowUpsCard'
import { PartDialog, PartRequest } from './PartDialog'
import { IconAction, PlanCard, TextAction } from './PlanPieces'
import { TABLE_METRICS, WeekProgressCard } from './WeekProgressCard'
import {
  METRIC_LABELS, PLAN_STATUS_LABELS, byNumberThenId, longDate, mondayOfDay, num, periodLabel, todayCdmx,
} from './planFormat'
import { PLAN_PARTS, PLAN_PART_EDITS } from './planResources'

/** De cada meta, la que rige la semana de `monday`: la de inicio más reciente. */
export const goalsInForce = (goals: CareerEntity[], monday: string): CareerEntity[] => {
  const chosen = new Map<string, CareerEntity>()
  const from = (goal: CareerEntity) => String(goal.from_week ?? '')
  for (const goal of goals) {
    const key = `${goal.metric}:${goal.scope}`
    const current = chosen.get(key)
    if (from(goal) <= monday && (!current || from(goal) >= from(current))) chosen.set(key, goal)
  }
  return Array.from(chosen.values()).sort(byNumberThenId('position'))
}

/**
 * Cambiar una meta que ya rigió semanas pasadas no las reescribe: se da de alta
 * otra desde el lunes de esta semana.
 */
export const newGoalVersion = (goal: CareerEntity, monday: string) => (payload: Record<string, unknown>) => {
  const changed = ['metric', 'scope', 'target'].some((key) => String(payload[key]) !== String(goal[key]))
  const created = goal.created_at ? todayCdmx(new Date(String(goal.created_at))) : monday
  const start = String(goal.from_week ?? mondayOfDay(created))
  return changed && start < monday ? { ...payload, from_week: monday } : null
}

export const SearchPlanView: React.FC<RecordPageProps> = ({ item, onBack, onEdit, onDelete, details }) => {
  const planId = String(item.id)
  const listParams = { limit: 100, filters: { plan_id: planId } }
  const summary = usePlanSummary(planId)
  const week = usePlanWeek(planId)
  const goalList = useCareerList<CareerEntity>('plan-goals', listParams)
  const channelList = useCareerList<CareerEntity>('plan-channels', listParams)
  const companyList = useCareerList<CareerEntity>('plan-companies', listParams)
  const followUpList = useCareerList<CareerEntity>('follow-ups', { limit: 100, sortBy: 'due_on', sortDir: 'desc' })
  const { options: roles } = useFkOptions(item.target_role_id ? 'target-roles' : undefined, 'role_name')
  const { options: companyNames } = useFkOptions('target-companies', 'company_name')
  const [editing, setEditing] = useState(false)
  const [dialog, setDialog] = useState<PartRequest | null>(null)

  const monday = mondayOfDay(todayCdmx())
  const open = (config: PartRequest['config'], record?: CareerEntity, extra?: Partial<PartRequest>) =>
    setDialog({ config, record, presetValues: { plan_id: planId }, ...extra })

  const goals = goalsInForce(goalList.data ?? [], monday)
  const periodGoals = goals.filter((goal) => goal.scope === 'period' && !TABLE_METRICS.includes(String(goal.metric)))
  const channels = [...(channelList.data ?? [])].sort(byNumberThenId('position'))
  const channelHours = channels.reduce((total, channel) => total + num(channel.weekly_hours), 0)
  const maxHours = Math.max(...channels.map((channel) => num(channel.weekly_hours)), 1)
  const capacity = summary.data?.plan.weekly_capacity_hours ?? null
  const companies = [...(companyList.data ?? [])].sort(byNumberThenId('priority'))

  const start = (item.period_start as string | null) ?? null
  const end = (item.period_end as string | null) ?? null
  const status = String(item.plan_status ?? '')
  const role = roles.find((option) => option.value === item.target_role_id)?.label
  const name = String(item.name ?? '') || role
  const facts = [
    item.weekly_capacity_hours != null ? `${item.weekly_capacity_hours} h por semana` : '',
    item.min_fit != null ? `compatibilidad mínima ${item.min_fit}` : '',
  ].filter(Boolean)

  const failed = [summary, week, goalList, channelList, companyList, followUpList].find((query) => query.isError)
  const loading = summary.isLoading || week.isLoading

  return (
    <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden">
      <div className="mx-auto w-full max-w-[1200px] min-w-0 pb-4">
        <header className="mb-4">
          <button type="button" onClick={onBack} className="inline-flex items-center gap-1 min-h-[36px] text-sm text-text-secondary">
            <ArrowLeft size={15} aria-hidden="true" /> Planes de búsqueda
          </button>
          <div className="flex items-start justify-between gap-2">
            <h1 className="text-2xl font-bold text-text">Plan de búsqueda</h1>
            <IconAction
              label={editing ? 'Terminar de editar' : 'Editar plan'}
              icon={editing ? Check : Pencil}
              aria-pressed={editing}
              onClick={() => setEditing((value) => !value)}
            />
          </div>
          {name && <p className="text-text break-words">{name}</p>}
          <p className="text-text-secondary text-sm">
            {periodLabel(start, end)}
            {status ? ` · ${PLAN_STATUS_LABELS[status] ?? status}` : ''}
          </p>
          {facts.length > 0 && <p className="text-text-secondary text-sm">{facts.join(' · ')}</p>}
          {editing && (
            <div className="flex flex-wrap items-center gap-x-5">
              <TextAction onClick={onEdit}>Editar datos del plan</TextAction>
              <TextAction onClick={onDelete} className="!text-red-600 dark:!text-red-400">
                Eliminar plan
              </TextAction>
            </div>
          )}
        </header>

        {failed && (
          <p role="alert" className="text-red-600 dark:text-red-400 text-sm mb-3">
            {getErrorMessage(failed.error)}
          </p>
        )}
        {loading && <LoadingSpinner fullScreen={false} message="Calculando el avance..." />}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 lg:gap-4 items-start">
          <div className="flex flex-col gap-3 lg:gap-4 min-w-0">
            {summary.data && (
              <WeekProgressCard summary={summary.data}>
                {editing && (
                  <div className="mt-3 border-t border-slate-500/25 pt-2">
                    <ul>
                      {goals.map((goal) => (
                        <li key={goal.id} className="flex items-center justify-between gap-2 text-sm">
                          <span className="min-w-0 break-words">
                            {METRIC_LABELS[String(goal.metric)]}: {num(goal.target)}{' '}
                            {goal.scope === 'week' ? 'por semana' : 'en el periodo'}
                          </span>
                          <IconAction
                            label={`Editar meta ${METRIC_LABELS[String(goal.metric)]}`}
                            onClick={() => open(PLAN_PARTS.goal, goal, { saveAsNew: newGoalVersion(goal, monday) })}
                          />
                        </li>
                      ))}
                    </ul>
                    <div className="flex justify-end">
                      <TextAction onClick={() => open(PLAN_PARTS.goal)}>+ Meta</TextAction>
                    </div>
                  </div>
                )}
              </WeekProgressCard>
            )}

            {summary.data && (
              <PlanCard
                title="Meta del periodo"
                subtitle={
                  periodGoals.length === 1 && periodGoals[0].metric === 'interviews' && end
                    ? `Entrevistas conseguidas de aquí al ${longDate(end)}.`
                    : 'Lo que se quiere lograr en todo el periodo.'
                }
              >
                {periodGoals.length === 0 && <p className="text-text-secondary text-sm">Sin meta del periodo</p>}
                {periodGoals.map((goal) => {
                  const actual = summary.data.totals[String(goal.metric)] ?? 0
                  return (
                    <div key={goal.id} className="mb-1 last:mb-0">
                      {periodGoals.length > 1 && <p className="text-sm text-text mb-1">{METRIC_LABELS[String(goal.metric)]}</p>}
                      <div className="flex items-center gap-3">
                        <GradientBar ratio={actual / num(goal.target)} />
                        <span className="text-sm font-semibold text-text whitespace-nowrap tabular-nums">
                          {actual} de {num(goal.target)}
                        </span>
                      </div>
                    </div>
                  )
                })}
              </PlanCard>
            )}

            <PlanCard title="Canales y horas" subtitle="Cuánto tiempo semanal se lleva cada canal.">
              {channels.length === 0 && <p className="text-text-secondary text-sm">Sin canales todavía</p>}
              <ul className="space-y-2.5">
                {channels.map((channel) => (
                  <li key={channel.id}>
                    <div className="flex items-center justify-between gap-2 text-sm mb-1">
                      <span className="text-text min-w-0 break-words flex-1">{String(channel.name)}</span>
                      <span className="text-text whitespace-nowrap tabular-nums">{num(channel.weekly_hours)} h</span>
                      {editing && (
                        <IconAction label={`Editar canal ${String(channel.name)}`} onClick={() => open(PLAN_PARTS.channel, channel)} />
                      )}
                    </div>
                    <GradientBar ratio={num(channel.weekly_hours) / maxHours} />
                  </li>
                ))}
              </ul>
              {capacity != null && channelHours > capacity && (
                <p className="mt-3 text-sm font-semibold text-amber-700 dark:text-amber-400">
                  Suman {channelHours} h: {channelHours - capacity} h más de las que tienes.
                </p>
              )}
              {editing && (
                <div className="flex justify-end">
                  <TextAction onClick={() => open(PLAN_PARTS.channel)}>+ Canal</TextAction>
                </div>
              )}
            </PlanCard>
          </div>

          <div className="flex flex-col gap-3 lg:gap-4 min-w-0">
            {week.data && (
              <AgendaCard
                planId={planId}
                agenda={week.data.agenda}
                editing={editing}
                onAdd={() => open(PLAN_PARTS.block)}
                onEdit={(block) => open(PLAN_PARTS.block, block)}
              />
            )}

            <PlanCard title="Empresas del plan" subtitle="En orden de prioridad para investigar y contactar.">
              {companies.length === 0 && <p className="text-text-secondary text-sm">Sin empresas todavía</p>}
              <ul>
                {companies.map((company) => {
                  const label =
                    companyNames.find((option) => option.value === company.target_company_id)?.label ??
                    String(company.target_company_id)
                  return (
                    <li key={company.id} className="flex items-center gap-2 py-1">
                      <span className="text-sm text-text flex-1 min-w-0 break-words">{label}</span>
                      {company.priority != null && (
                        <span className="text-text-secondary text-xs whitespace-nowrap">Prioridad {num(company.priority)}</span>
                      )}
                      {editing && <IconAction label={`Editar empresa ${label}`} onClick={() => open(PLAN_PART_EDITS.company, company)} />}
                    </li>
                  )
                })}
              </ul>
              {editing && (
                <div className="flex justify-end">
                  <TextAction onClick={() => open(PLAN_PARTS.company)}>+ Empresa</TextAction>
                </div>
              )}
            </PlanCard>

            <FollowUpsCard
              followUps={followUpList.data ?? []}
              editing={editing}
              onAdd={() => setDialog({ config: PLAN_PARTS.followUp })}
              onEdit={(followUp) => setDialog({ config: PLAN_PART_EDITS.followUp, record: followUp })}
            />

            <PlanCard title="Lecciones del plan anterior" subtitle="Lo que este plan cambia.">
              <p className="text-sm text-text whitespace-pre-line break-words">
                {String(item.lessons_learned ?? '') || 'Sin lecciones registradas'}
              </p>
            </PlanCard>
          </div>
        </div>

        <details className="mt-3">
          <summary className="cursor-pointer min-h-[44px] flex items-center text-sm font-medium text-primary">
            Todos los datos del registro
          </summary>
          <div className="card p-4">{details}</div>
        </details>
      </div>

      {dialog && <PartDialog {...dialog} onClose={() => setDialog(null)} />}
    </div>
  )
}

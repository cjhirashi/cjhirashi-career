import React, { useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { WeekSelector, useDashboardWeek } from '@/components/career/dashboard/SearchWeek'
import { AgendaCard } from '@/components/career/plan/AgendaCard'
import { FollowUpsCard } from '@/components/career/plan/FollowUpsCard'
import { PartDialog } from '@/components/career/plan/PartDialog'
import { PlanCard } from '@/components/career/plan/PlanPieces'
import { METRIC_LABELS, mondayOfDay, todayCdmx } from '@/components/career/plan/planFormat'
import { PLAN_PARTS } from '@/components/career/plan/planResources'
import { DraftsCard } from '@/components/career/search/DraftsCard'
import { GoalColumns } from '@/components/career/search/GoalColumns'
import { QuickAdd } from '@/components/career/search/QuickAdd'
import { RecordsDialog } from '@/components/career/search/RecordsDialog'
import { ErrorText, NoActivePlan, SearchPage } from '@/components/career/search/SearchPieces'
import { LoadingSpinner } from '@/components/LoadingSpinner'
import { useCareerList } from '@/hooks/useCareerResource'
import type { CareerEntity } from '@/types/career'

interface Opened {
  title: string
  kind: string
  ids: string[]
}

export const MyWeekPage: React.FC = () => {
  const week = useDashboardWeek()
  const followUps = useCareerList<CareerEntity>('follow-ups', { limit: 100, sortBy: 'due_on', sortDir: 'desc' })
  const [opened, setOpened] = useState<Opened | null>(null)
  const report = week.report
  const today = todayCdmx()
  const isCurrent = week.start === mondayOfDay(today)
  // Las que no cuentan para la meta ya vienen como avisos de compatibilidad.
  const notices = report?.warnings ?? []

  return (
    <SearchPage title="Mi semana" action={<QuickAdd />}>
      <WeekSelector week={week} />
      {week.noPlan ? <NoActivePlan /> : <ErrorText>{week.error}</ErrorText>}
      {week.isLoading && <LoadingSpinner fullScreen={false} message="Calculando la semana..." />}

      <div className={`grid grid-cols-1 gap-3 lg:gap-4 items-start mt-2 ${report ? 'lg:grid-cols-2' : ''}`}>
        <div className={report ? 'flex flex-col gap-3 lg:gap-4 min-w-0' : 'hidden'}>
          {report && (
            <PlanCard title="Semana contra meta" subtitle="Cada columna se llena al llegar a la meta. Tócala para ver de dónde sale.">
              {report.goals.length === 0 ? (
                <p className="text-text-secondary text-sm">El plan activo no tiene metas.</p>
              ) : (
                <GoalColumns
                  goals={report.goals}
                  onOpen={(goal) => setOpened({ title: METRIC_LABELS[goal.metric], kind: goal.metric, ids: goal.ids })}
                />
              )}
              {report.hours.planned > 0 && (
                <p className="text-sm text-text-secondary mt-3 tabular-nums">
                  Horas marcadas: {report.hours.logged} de {report.plan.weekly_capacity_hours ?? report.hours.planned} h
                </p>
              )}
            </PlanCard>
          )}

          {notices.length > 0 && (
            <PlanCard title="Por revisar" subtitle="Avisos de la semana; no bloquean nada.">
              <ul>
                {notices.map((notice) => (
                  <li key={notice.code}>
                    <button
                      type="button"
                      onClick={() => setOpened({ title: notice.message, kind: notice.code, ids: notice.ids })}
                      className="w-full flex items-center gap-2 min-h-[44px] text-left"
                    >
                      <span className="flex-1 min-w-0 text-sm text-amber-700 dark:text-amber-400 break-words">{notice.message}</span>
                      <span className="text-sm font-semibold text-text tabular-nums">{notice.ids.length}</span>
                      <ChevronRight size={16} className="text-text-secondary flex-shrink-0" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            </PlanCard>
          )}
        </div>

        <div className="flex flex-col gap-3 lg:gap-4 min-w-0">
          {report && (
            <AgendaCard
              key={week.start}
              planId={report.plan.id}
              agenda={report.agenda}
              editing={false}
              onlyDate={isCurrent ? today : undefined}
            />
          )}
          {report && (
            <FollowUpsCard
              followUps={followUps.data ?? []}
              until={report.week.end}
              editing={false}
              onAdd={() => setOpened({ title: '', kind: 'new_follow_up', ids: [] })}
            />
          )}
          <DraftsCard />
        </div>
      </div>

      {opened && opened.kind !== 'new_follow_up' && <RecordsDialog {...opened} onClose={() => setOpened(null)} />}
      {opened?.kind === 'new_follow_up' && <PartDialog config={PLAN_PARTS.followUp} onClose={() => setOpened(null)} />}
    </SearchPage>
  )
}

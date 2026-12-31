import React, { useState } from 'react'
import { AxiosError } from 'axios'
import { Modal } from '@/components/Modal'
import { GradientBar, GRADIENTS } from '@/components/career/dashboard/DashboardCharts'
import { PlanCard, TextAction } from '@/components/career/plan/PlanPieces'
import { WeekProgressCard } from '@/components/career/plan/WeekProgressCard'
import { METRIC_LABELS, shortDate } from '@/components/career/plan/planFormat'
import { ErrorText, NoActivePlan, SearchPage } from '@/components/career/search/SearchPieces'
import { CHANNEL_LABELS, SEARCH_FORMS } from '@/components/career/search/searchResources'
import { ResourceForm } from '@/components/career/ResourceForm'
import { LoadingSpinner } from '@/components/LoadingSpinner'
import { useCareerList, useCloseWeek, usePlanSummary } from '@/hooks/useCareerResource'
import type { CareerEntity } from '@/types/career'
import type { PlanSummary, SummaryWeek } from '@/types/searchPlan'
import { getErrorMessage } from '@/utils/errors'

const range = (week: SummaryWeek) => `${shortDate(week.start)} al ${shortDate(week.end)}`

const CloseWeekDialog: React.FC<{
  planId: string
  week: SummaryWeek
  record?: CareerEntity
  onClose: () => void
}> = ({ planId, week, record, onClose }) => {
  const close = useCloseWeek(planId)
  return (
    <Modal title={`Cerrar semana del ${range(week)}`} onClose={onClose} maxWidth="max-w-md">
      <ErrorText>{close.isError ? getErrorMessage(close.error) : null}</ErrorText>
      <p className="text-xs text-text-secondary mb-3">
        Las cifras quedan congeladas como están ahora.
        {week.status === 'current' ? ' La semana todavía no termina.' : ''}
      </p>
      <ResourceForm
        config={SEARCH_FORMS.closeWeek}
        initialValues={record}
        onSubmit={(payload) => close.mutate({ start: week.start, payload }, { onSuccess: onClose })}
        onCancel={onClose}
        isSubmitting={close.isPending}
        submitLabel="Cerrar semana"
        layout="stacked"
      />
    </Modal>
  )
}

const History: React.FC<{ summary: PlanSummary }> = ({ summary }) => {
  const planId = summary.plan.id
  const records = useCareerList<CareerEntity>('plan-weeks', { limit: 100, filters: { plan_id: planId } })
  const [closing, setClosing] = useState<SummaryWeek | null>(null)
  const started = summary.weeks.filter((week) => week.status !== 'future').reverse()
  const channels = Object.entries(summary.by_channel).sort((a, b) => b[1].applications - a[1].applications)
  const most = Math.max(...channels.map(([, row]) => row.applications), 1)

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 lg:gap-4 items-start">
      <div className="flex flex-col gap-3 lg:gap-4 min-w-0">
        <WeekProgressCard summary={summary} />

        <PlanCard title="Total del plan" subtitle="Lo logrado en todo el periodo.">
          <dl className="grid grid-cols-2 gap-x-4 gap-y-1">
            {Object.entries(summary.totals).map(([metric, value]) => (
              <div key={metric} className="flex justify-between gap-2 text-sm">
                <dt className="text-text-secondary min-w-0 break-words">{METRIC_LABELS[metric] ?? metric}</dt>
                <dd className="text-text font-semibold tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
        </PlanCard>
      </div>

      <div className="flex flex-col gap-3 lg:gap-4 min-w-0">
        <PlanCard title="Semana contra semana" subtitle="Cuánto de las metas semanales se cumplió.">
          {started.length === 0 && <p className="text-text-secondary text-sm">El plan todavía no empieza.</p>}
          <ul className="space-y-3">
            {started.map((week) => {
              const record = records.data?.find((row) => row.week_start === week.start)
              return (
                <li key={week.start}>
                  <div className="flex items-center justify-between gap-2 text-sm mb-1">
                    <span className="text-text min-w-0 break-words">{range(week)}</span>
                    <span className="text-text font-semibold tabular-nums">
                      {week.completion_percentage != null ? `${week.completion_percentage}%` : '–'}
                    </span>
                  </div>
                  <GradientBar ratio={(week.completion_percentage ?? 0) / 100} gradient={GRADIENTS.cianVioleta} />
                  {week.closed ? (
                    <div className="mt-1 text-xs text-text-secondary break-words">
                      <p className="font-semibold">Cerrada</p>
                      {record?.review ? <p className="whitespace-pre-line">{String(record.review)}</p> : null}
                      {record?.adjustments ? <p className="whitespace-pre-line">Ajuste: {String(record.adjustments)}</p> : null}
                    </div>
                  ) : (
                    <div className="flex justify-end">
                      <TextAction disabled={records.isLoading} onClick={() => setClosing(week)} aria-label={`Cerrar semana del ${range(week)}`}>
                        Cerrar semana
                      </TextAction>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        </PlanCard>

        <PlanCard title="Resultado por canal" subtitle="Postulaciones del periodo y cuántas tuvieron respuesta de una persona.">
          {channels.length === 0 && <p className="text-text-secondary text-sm">Aún no hay postulaciones en el periodo.</p>}
          <ul className="space-y-3">
            {channels.map(([channel, row]) => (
              <li key={channel}>
                <div className="flex justify-between gap-2 text-sm mb-1">
                  <span className="text-text min-w-0 break-words">{CHANNEL_LABELS[channel] ?? channel}</span>
                  <span className="text-text font-semibold tabular-nums">{row.applications}</span>
                </div>
                <GradientBar ratio={row.applications / most} gradient={GRADIENTS.violetaRosa} />
                <p className="text-xs text-text-secondary mt-1">
                  {row.responses} con respuesta ({Math.round((row.responses / row.applications) * 100)}%) · {row.interviews} a entrevista
                </p>
              </li>
            ))}
          </ul>
        </PlanCard>
      </div>

      {closing && (
        <CloseWeekDialog
          planId={planId}
          week={closing}
          record={records.data?.find((row) => row.week_start === closing.start)}
          onClose={() => setClosing(null)}
        />
      )}
    </div>
  )
}

export const HistoryPage: React.FC = () => {
  const summary = usePlanSummary('active')
  const noPlan = summary.error instanceof AxiosError && summary.error.response?.status === 404

  return (
    <SearchPage title="Historial">
      {noPlan ? <NoActivePlan /> : <ErrorText>{summary.isError ? getErrorMessage(summary.error) : null}</ErrorText>}
      {summary.isLoading && <LoadingSpinner fullScreen={false} message="Calculando el historial..." />}
      {summary.data && <History summary={summary.data} />}
    </SearchPage>
  )
}

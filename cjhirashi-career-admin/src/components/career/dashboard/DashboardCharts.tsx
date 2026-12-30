import React, { useState } from 'react'
import type { KpiMetric, PlatformResult, SearchOverview, WeeklySearchMetrics } from '@/types/career'
import { fillWeeks } from './weekTrend'

/**
 * Degradados del dashboard de búsqueda (estándar de gráficas: nada plano).
 * Son propios de este dashboard; CHART_COLORS sigue plano porque lo usa el portal.
 */
export const GRADIENTS = {
  indigoCian: 'linear-gradient(90deg, #6366f1 0%, #06b6d4 100%)',
  cianVioleta: 'linear-gradient(90deg, #06b6d4 0%, #8b5cf6 100%)',
  violetaRosa: 'linear-gradient(90deg, #8b5cf6 0%, #ec4899 100%)',
} as const

/** Barra de avance con degradado; `ratio` de 0 a 1. */
export const GradientBar: React.FC<{ ratio: number; gradient?: string }> = ({
  ratio,
  gradient = GRADIENTS.indigoCian,
}) => (
  <div className="relative w-full h-2.5 rounded-full bg-slate-500/15 overflow-hidden">
    <div
      className="absolute inset-y-0 left-0 rounded-full"
      style={{ width: `${Math.min(Math.max(ratio, 0), 1) * 100}%`, background: gradient }}
    />
  </div>
)

const STAGE_GRADIENTS = [GRADIENTS.indigoCian, GRADIENTS.cianVioleta, GRADIENTS.violetaRosa, GRADIENTS.violetaRosa]

const formatWeekLabel = (isoDate: string): string => {
  const date = new Date(`${isoDate}T00:00:00Z`)
  return date.toLocaleDateString('es-MX', { day: '2-digit', month: '2-digit', timeZone: 'UTC' })
}

/** Embudo: una barra por etapa, con la tasa de conversión entre etapas. */
export const FunnelBars: React.FC<{ funnel: SearchOverview['funnel']; rates: KpiMetric[] }> = ({ funnel, rates }) => {
  const max = Math.max(...funnel.map((stage) => stage.value), 1)
  const successRate = rates.find((rate) => rate.label === 'Tasa de Éxito Total')
  return (
    <div className="space-y-4">
      {funnel.map((stage, i) => {
        const rate = i > 0 ? rates[i - 1] : null
        return (
          <div key={stage.label}>
            {rate && (
              <p className="text-text-secondary text-xs mb-1 break-words">
                ↓ {rate.label}:{' '}
                <span className="text-text font-semibold mono">
                  {rate.value_percentage !== null ? `${rate.value_percentage}%` : '—'}
                </span>
                {rate.detail ? ` (${rate.detail})` : ''}
              </p>
            )}
            <div className="flex items-center justify-between text-sm mb-1 gap-2">
              <span className="text-text-secondary break-words min-w-0">{stage.label}</span>
              <span className="text-text font-semibold mono">{stage.value}</span>
            </div>
            <GradientBar ratio={stage.value / max} gradient={STAGE_GRADIENTS[i % STAGE_GRADIENTS.length]} />
          </div>
        )
      })}
      {successRate && (
        <p className="text-text-secondary text-xs pt-2 break-words">
          {successRate.label}:{' '}
          <span className="text-text font-semibold mono">
            {successRate.value_percentage !== null ? `${successRate.value_percentage}%` : '—'}
          </span>
          {successRate.detail ? ` (${successRate.detail})` : ''}
        </p>
      )}
    </div>
  )
}

/**
 * Tendencia: una columna por semana. Las semanas sin registro quedan en cero
 * con una marca plana, para distinguir «no hubo» de «no se midió».
 */
export const TrendColumns: React.FC<{ weekly: WeeklySearchMetrics[] | undefined; count?: number }> = ({
  weekly,
  count = 8,
}) => {
  const weeks = fillWeeks(weekly, count)
  const max = Math.max(...weeks.map((week) => week.applications), 1)
  return (
    <div>
      <div className="flex items-end gap-1 sm:gap-2 h-44" role="img" aria-label="Postulaciones por semana, últimas 8 semanas">
        {weeks.map((week) => (
          <div key={week.weekStart} className="flex-1 min-w-0 flex flex-col items-center justify-end h-full">
            <span className="text-text-secondary text-[11px] mono mb-1">{week.applications}</span>
            {week.applications > 0 ? (
              <div
                className="w-full rounded-t-md"
                style={{
                  height: `${(week.applications / max) * 100}%`,
                  background: GRADIENTS.indigoCian,
                }}
              />
            ) : (
              <div className="w-full h-0.5 rounded-sm bg-glass" />
            )}
          </div>
        ))}
      </div>
      <div className="flex gap-1 sm:gap-2 mt-2">
        {weeks.map((week) => (
          <span key={week.weekStart} className="flex-1 min-w-0 text-center text-text-secondary text-[10px] truncate">
            {formatWeekLabel(week.weekStart)}
          </span>
        ))}
      </div>
    </div>
  )
}

/** Canales de mercado: aplicaciones enviadas por canal, 8 visibles y «ver todos». */
export const ChannelBars: React.FC<{ channels: PlatformResult[]; visibleLimit?: number }> = ({
  channels,
  visibleLimit = 8,
}) => {
  const [expanded, setExpanded] = useState(false)
  const sorted = [...channels].sort((a, b) => b.applications - a.applications || b.vacancies - a.vacancies)
  const withApplications = sorted.filter((channel) => channel.applications > 0)
  if (withApplications.length === 0) {
    return (
      <p className="text-text-secondary text-sm text-center py-10">Aún no hay aplicaciones por canal.</p>
    )
  }
  const visible = expanded ? withApplications : withApplications.slice(0, visibleLimit)
  const max = Math.max(...withApplications.map((channel) => channel.applications), 1)
  return (
    <div className="space-y-3">
      {visible.map((channel) => (
        <div key={channel.platform}>
          <div className="flex items-center justify-between text-sm mb-1 gap-2">
            <span className="text-text-secondary break-words min-w-0">{channel.platform}</span>
            <span className="text-text font-semibold mono whitespace-nowrap">
              {channel.applications} de {channel.vacancies}
            </span>
          </div>
          <GradientBar ratio={channel.applications / max} gradient={GRADIENTS.violetaRosa} />
        </div>
      ))}
      {withApplications.length > visibleLimit && (
        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          className="text-primary text-sm font-medium min-h-[44px] px-2"
        >
          {expanded ? 'Ver menos' : `Ver todos (${withApplications.length})`}
        </button>
      )}
    </div>
  )
}

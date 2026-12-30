import React from 'react'
import { Target, Briefcase, ClipboardList, Handshake, TrendingUp, Flag, Radar, Clock, Bell, Percent } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { useWeeklyMetrics, useSearchOverview, useCareerCount } from '@/hooks/useCareerResource'
import { LoadingSpinner } from '@/components/LoadingSpinner'
import { getErrorMessage } from '@/utils/errors'
import { SectionCard } from '@/components/career/MetricsCharts'
import { DataGap } from '@/components/career/dashboard/DataGap'
import { FunnelBars, TrendColumns, ChannelBars } from '@/components/career/dashboard/DashboardCharts'
import { DashboardDetail } from '@/components/career/dashboard/DashboardDetail'
import { fillWeeks } from '@/components/career/dashboard/weekTrend'
import type { WeeklySearchMetrics } from '@/types/career'

const formatWeekStart = (value: string | null): string => {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' })
}

const StatCard: React.FC<{ label: string; value: number | undefined; note: string; icon: React.ElementType }> = ({
  label,
  value,
  note,
  icon: Icon,
}) => (
  <div className="stat-card">
    <div className="flex items-center justify-between gap-2">
      <div className="min-w-0">
        <p className="text-text-secondary text-sm font-medium">{label}</p>
        <p className="text-3xl font-bold text-text mono mt-2">{value ?? '—'}</p>
      </div>
      <Icon size={28} className="text-primary flex-shrink-0" aria-hidden="true" />
    </div>
    <p className="text-text-secondary text-xs mt-4">{note}</p>
  </div>
)

const WeeklyTable: React.FC<{ weekly: WeeklySearchMetrics[] }> = ({ weekly }) => (
  <div className="overflow-x-auto -mx-6 px-6">
    <table className="min-w-full text-sm">
      <thead>
        <tr className="border-b border-slate-200 dark:border-slate-700 text-left text-slate-500 dark:text-slate-400">
          <th className="px-3 py-2 font-medium whitespace-nowrap">Semana</th>
          <th className="px-3 py-2 font-medium whitespace-nowrap">Aplicaciones</th>
          <th className="px-3 py-2 font-medium whitespace-nowrap">Respuestas</th>
          <th className="px-3 py-2 font-medium whitespace-nowrap">% Respuesta</th>
          <th className="px-3 py-2 font-medium whitespace-nowrap">Entrevistas</th>
          <th className="px-3 py-2 font-medium whitespace-nowrap">Ofertas</th>
          <th className="px-3 py-2 font-medium whitespace-nowrap">Rechazos</th>
        </tr>
      </thead>
      <tbody>
        {weekly.map((week, idx) => (
          <tr key={week.week_start ?? idx} className="border-b border-slate-100 dark:border-slate-800 last:border-0">
            <td className="px-3 py-2 whitespace-nowrap text-text mono">{formatWeekStart(week.week_start)}</td>
            <td className="px-3 py-2 whitespace-nowrap mono">{week.applications_sent}</td>
            <td className="px-3 py-2 whitespace-nowrap mono">{week.responses_received}</td>
            <td className="px-3 py-2 whitespace-nowrap mono">
              {week.response_rate_percentage !== null ? `${week.response_rate_percentage}%` : '—'}
            </td>
            <td className="px-3 py-2 whitespace-nowrap mono">{week.interviews_scheduled}</td>
            <td className="px-3 py-2 whitespace-nowrap mono">{week.offers}</td>
            <td className="px-3 py-2 whitespace-nowrap mono">{week.rejections}</td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
)

export const DashboardPage: React.FC = () => {
  const { user } = useAuth()
  const { data: weeklyMetrics, isLoading: metricsLoading, isError: metricsError, error: metricsErrorObj } =
    useWeeklyMetrics(8)
  const { data: overview, isLoading: overviewLoading, isError: overviewError, error: overviewErrorObj } =
    useSearchOverview()
  const { data: vacanciesCount } = useCareerCount('vacancies')
  const { data: applicationsCount } = useCareerCount('applications')
  const { data: interviewsCount } = useCareerCount('interviews')
  const { data: contactsCount } = useCareerCount('networking-contacts')

  const trendWeeks = fillWeeks(weeklyMetrics, 8)
  const hasAnyTrendRecord = trendWeeks.some((week) => week.hasRecord)

  return (
    <div className="mx-auto w-full max-w-[1200px] min-w-0">
      {/* Encabezado */}
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-text">Dashboard</h1>
        <p className="text-text-secondary mt-2 break-words">Hola, {user?.full_name ?? 'Carlos'}</p>
      </div>

      {/* Totales */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6 mb-6">
        <StatCard label="Vacantes" value={vacanciesCount} note="Vacantes en seguimiento" icon={Target} />
        <StatCard label="Postulaciones" value={applicationsCount} note="Postulaciones enviadas" icon={Briefcase} />
        <StatCard label="Entrevistas" value={interviewsCount} note="Rondas realizadas" icon={ClipboardList} />
        <StatCard label="Contactos" value={contactsCount} note="Red de networking" icon={Handshake} />
      </div>

      {overviewLoading && <LoadingSpinner fullScreen={false} message="Cargando operativa de búsqueda..." />}
      {overviewError && <p className="text-red-600 dark:text-red-400 text-sm mb-6">{getErrorMessage(overviewErrorObj)}</p>}

      {!overviewLoading && !overviewError && overview && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Semana contra meta: las metas semanales todavía no existen en la base */}
          <SectionCard
            title="Semana contra meta"
            subtitle="Cada barra se llena al llegar a la meta de la semana."
            icon={Flag}
          >
            <DataGap
              state="Sin dato"
              reason="Las metas semanales todavía no existen en la base. Aparecerán cuando el plan de búsqueda las registre."
            />
          </SectionCard>

          {/* Embudo */}
          <SectionCard
            title="Embudo de conversión"
            subtitle="De cada vacante revisada, cuántas llegan a entrevista u oferta."
            icon={TrendingUp}
          >
            {overview.funnel[0]?.value === 0 ? (
              <p className="text-text-secondary text-sm text-center py-10">Aún no hay vacantes registradas.</p>
            ) : (
              <FunnelBars funnel={overview.funnel} rates={overview.funnel_conversion_rates} />
            )}
          </SectionCard>

          {/* Tendencia: ancho completo en escritorio */}
          <div className="md:col-span-2">
            <SectionCard
              title="Tendencia por semana"
              subtitle="Cada barra es una semana. Las semanas sin registro aparecen en cero."
              icon={TrendingUp}
            >
              {metricsLoading && <LoadingSpinner fullScreen={false} message="Cargando métricas..." />}
              {metricsError && <p className="text-red-600 dark:text-red-400 text-sm">{getErrorMessage(metricsErrorObj)}</p>}
              {!metricsLoading && !metricsError && !hasAnyTrendRecord && (
                <p className="text-text-secondary text-sm text-center py-6">Aún no hay actividad de búsqueda registrada.</p>
              )}
              {!metricsLoading && !metricsError && hasAnyTrendRecord && (
                <div className="space-y-4">
                  <TrendColumns weekly={weeklyMetrics} count={8} />
                  <details className="group">
                    <summary className="text-primary text-sm font-medium cursor-pointer min-h-[44px] flex items-center">
                      Ver tabla
                    </summary>
                    <p className="text-text-secondary text-xs mb-2">
                      La columna % Respuesta cuenta acuses automáticos y se corrige con el dato de respuestas humanas.
                    </p>
                    <WeeklyTable weekly={weeklyMetrics ?? []} />
                  </details>
                </div>
              )}
            </SectionCard>
          </div>

          {/* Tasa de respuesta: sin dato hasta contar solo respuestas humanas */}
          <SectionCard
            title="Tasa de respuesta"
            subtitle="Respuestas de personas por postulación. Un acuse automático no cuenta."
            icon={Percent}
          >
            <DataGap
              state="Sin dato"
              reason="Hoy la cifra cuenta los acuses automáticos como respuestas. Se muestra cuando se cuente solo respuestas humanas registradas."
            />
          </SectionCard>

          {/* Horas */}
          <SectionCard
            title="Horas de la semana"
            subtitle="Tiempo registrado frente a las 18 h del plan."
            icon={Clock}
          >
            <DataGap state="Sin registros" reason="Aún no hay bloques de tiempo registrados en el plan." />
          </SectionCard>

          {/* Seguimientos */}
          <SectionCard
            title="Seguimientos vencidos"
            subtitle="Pendientes cuya fecha ya pasó sin cerrarse."
            icon={Bell}
          >
            <DataGap state="—" reason="Todavía no existe la tabla de seguimientos; hoy viven en las notas de análisis." />
          </SectionCard>

          {/* Canales de mercado */}
          <div className="md:col-span-2">
            <SectionCard
              title="Canales de mercado"
              subtitle="Aplicaciones enviadas por canal. Un canal sin barra no tuvo aplicaciones."
              icon={Radar}
            >
              <ChannelBars channels={overview.vacancies_by_platform} visibleLimit={8} />
            </SectionCard>
          </div>

          {/* Más detalle */}
          <div className="md:col-span-2">
            <details className="group">
              <summary className="card cursor-pointer min-h-[44px] px-6 py-4 text-base font-semibold text-text list-none flex items-center justify-between">
                Más detalle
                <span className="text-text-secondary text-xs font-normal">Vacantes, aplicaciones, networking, empresas y plan</span>
              </summary>
              <div className="mt-6">
                <DashboardDetail overview={overview} />
              </div>
            </details>
          </div>
        </div>
      )}
    </div>
  )
}

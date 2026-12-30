import React from 'react'
import { Target, Briefcase, Handshake, Building2, ClipboardList } from 'lucide-react'
import type { KpiMetric, SearchOverview } from '@/types/career'
import { BreakdownBar, BreakdownPie, KpiCard, SectionCard } from '@/components/career/MetricsCharts'

const KpiRow: React.FC<{ kpis: KpiMetric[] }> = ({ kpis }) => (
  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
    {kpis.map((kpi) => (
      <KpiCard key={kpi.label} label={kpi.label} valuePercentage={kpi.value_percentage} detail={kpi.detail} />
    ))}
  </div>
)

const Mini: React.FC<{ label: string; value: React.ReactNode }> = ({ label, value }) => (
  <div>
    <p className="text-text-secondary text-xs">{label}</p>
    <p className="text-xl font-bold text-text mono mt-1">{value}</p>
  </div>
)

/**
 * Contenido de «Más detalle»: lo que antes vivía en el dashboard largo y en
 * «Métricas de Búsqueda». Sigue saliendo de search-overview; nada se captura aquí.
 * Se deja fuera la tasa de respuesta de empresas (incorrecta hasta corregirla)
 * y los segmentos de mercado (su contador es manual).
 */
export const DashboardDetail: React.FC<{ overview: SearchOverview }> = ({ overview }) => (
  <div className="space-y-6">
    <SectionCard
      title="Vacantes"
      subtitle="Calidad del triage: cuántas valen la pena aplicar, y cuántas de esas sí se aplicaron"
      icon={Target}
    >
      <div className="mb-6 space-y-6">
        <KpiRow
          kpis={[
            ...overview.vacancy_kpis,
            { label: 'Fit Promedio', value_percentage: overview.fit_percentage_avg, detail: null },
          ]}
        />
        <div className="grid grid-cols-3 gap-3 text-center">
          <Mini label="Fit mínimo" value={overview.fit_percentage_min ?? '—'} />
          <Mini label="Fit promedio" value={overview.fit_percentage_avg ?? '—'} />
          <Mini label="Fit máximo" value={overview.fit_percentage_max ?? '—'} />
        </div>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div>
          <p className="text-text-secondary text-xs font-medium mb-2">Vacantes por Evaluación</p>
          <BreakdownPie data={overview.vacancies_by_evaluation} emptyMessage="Aún no hay vacantes registradas." />
        </div>
        <div>
          <p className="text-text-secondary text-xs font-medium mb-2">Vacantes por Track</p>
          <BreakdownBar data={overview.vacancies_by_track} emptyMessage="Aún no hay vacantes registradas." />
        </div>
      </div>
    </SectionCard>

    <SectionCard title="Aplicaciones y Entrevistas" icon={Briefcase}>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div>
          <p className="text-text-secondary text-xs font-medium mb-2">Aplicaciones por Estado</p>
          <BreakdownPie data={overview.applications_by_status} emptyMessage="Aún no hay aplicaciones registradas." />
        </div>
        <div>
          <p className="text-text-secondary text-xs font-medium mb-2">Entrevistas por Resultado</p>
          <BreakdownBar data={overview.interviews_by_result} emptyMessage="Aún no hay entrevistas registradas." />
        </div>
      </div>
    </SectionCard>

    <SectionCard
      title="Networking"
      subtitle="Conversión de contacto a oportunidad - no solo cuántos contactos hay"
      icon={Handshake}
    >
      <div className="mb-6">
        <KpiRow kpis={overview.networking_kpis} />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div>
          <p className="text-text-secondary text-xs font-medium mb-2">Contactos por Estado</p>
          <BreakdownPie data={overview.networking_by_status} emptyMessage="Aún no hay contactos registrados." />
        </div>
        <div>
          <p className="text-text-secondary text-xs font-medium mb-2">Actividades Realizadas por Categoría</p>
          <BreakdownBar
            data={overview.networking_activities_by_category}
            emptyMessage="Aún no hay actividades de networking registradas."
          />
        </div>
      </div>
    </SectionCard>

    <SectionCard title="Empresas Diana" icon={Building2}>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div>
          <p className="text-text-secondary text-xs font-medium mb-2">Por Tier</p>
          <BreakdownBar data={overview.companies_by_tier} emptyMessage="Aún no hay empresas diana registradas." />
        </div>
        <div>
          <p className="text-text-secondary text-xs font-medium mb-2">Por Estado</p>
          <BreakdownPie data={overview.companies_by_status} emptyMessage="Aún no hay empresas diana registradas." />
        </div>
      </div>
    </SectionCard>

    <SectionCard title="Plan de Búsqueda Activo" icon={ClipboardList}>
      {!overview.active_search_plan ? (
        <p className="text-text-secondary text-sm text-center py-10">No hay ningún plan de búsqueda en progreso.</p>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-3 text-center">
            <Mini label="CVs objetivo" value={overview.active_search_plan.target_cvs_sent ?? '—'} />
            <Mini label="Entrevistas objetivo" value={overview.active_search_plan.target_interviews ?? '—'} />
            <Mini label="Ofertas objetivo" value={overview.active_search_plan.target_offers ?? '—'} />
          </div>
          <p className="text-text-secondary text-xs">
            El avance del plan se captura a mano en la base y hoy vale{' '}
            {overview.active_search_plan.completion_percentage}%. No se usa en el dashboard hasta que se calcule.
          </p>
        </div>
      )}
    </SectionCard>
  </div>
)

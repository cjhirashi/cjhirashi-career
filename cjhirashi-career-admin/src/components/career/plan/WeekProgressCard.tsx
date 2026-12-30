import React from 'react'
import type { Figure, PlanSummary } from '@/types/searchPlan'
import { PlanCard } from './PlanPieces'
import { shortDate } from './planFormat'

const COLUMNS = [
  { metric: 'vacancies_reviewed', short: 'Vac', name: 'vacantes' },
  { metric: 'applications', short: 'Post', name: 'postulaciones' },
  { metric: 'contacts_identified', short: 'Cont', name: 'contactos' },
  { metric: 'messages_sent', short: 'Msj', name: 'mensajes' },
  { metric: 'companies_researched', short: 'Emp', name: 'empresas' },
]
export const TABLE_METRICS = COLUMNS.map((column) => column.metric)

/** En una fila semanal, una meta de todo el periodo no es meta de esa semana. */
const cell = (figure: Figure | undefined, isTotal: boolean): string => {
  const actual = figure?.actual ?? '–'
  const showTarget = figure?.target != null && (isTotal || figure.scope === 'week')
  return showTarget ? `${actual}/${figure.target}` : String(actual)
}

export const WeekProgressCard: React.FC<{ summary: PlanSummary; children?: React.ReactNode }> = ({
  summary,
  children,
}) => {
  const hasPeriodColumn = COLUMNS.some((c) => summary.figures_total[c.metric]?.scope === 'period')
  const rows = [
    ...summary.weeks.map((week) => ({
      key: week.start,
      label: shortDate(week.start),
      figures: week.figures,
      current: week.status === 'current',
      future: week.status === 'future',
      total: false,
    })),
    { key: 'total', label: 'Total', figures: summary.figures_total, current: false, future: false, total: true },
  ]
  return (
    <PlanCard title="Avance por semana" subtitle="Lo logrado contra la meta de cada semana.">
      <table className="w-full text-[13px] tabular-nums">
        <thead>
          <tr className="text-text-secondary text-xs">
            <th className="text-left font-normal py-1 pl-1.5">Semana</th>
            {COLUMNS.map((column) => (
              <th key={column.metric} className="text-right font-normal py-1 last:pr-1.5">
                <abbr title={column.name} className="no-underline">
                  {column.short}
                </abbr>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={row.key}
              aria-current={row.current ? 'date' : undefined}
              className={[
                row.current ? 'bg-primary-light' : '',
                row.total ? 'border-t border-slate-500/25 font-semibold' : '',
                row.future ? 'text-text-secondary' : 'text-text',
              ].join(' ')}
            >
              <th
                scope="row"
                className={`text-left py-1.5 pl-1.5 rounded-l-lg whitespace-nowrap ${row.current || row.total ? 'font-semibold' : 'font-normal'}`}
              >
                {row.label}
              </th>
              {COLUMNS.map((column) => (
                <td key={column.metric} className="text-right py-1.5 pl-1 whitespace-nowrap last:pr-1.5 last:rounded-r-lg">
                  {cell(row.figures[column.metric], row.total)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-text-secondary text-[11px] mt-2">
        Vacantes, postulaciones, contactos, mensajes, empresas.
        {hasPeriodColumn ? ' Empresas tiene una meta para todo el periodo: se compara en el total.' : ''}
      </p>
      {children}
    </PlanCard>
  )
}

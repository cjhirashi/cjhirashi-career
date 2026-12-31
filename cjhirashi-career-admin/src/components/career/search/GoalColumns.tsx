import React from 'react'
import { GRADIENTS } from '@/components/career/dashboard/DashboardCharts'
import { METRIC_LABELS } from '@/components/career/plan/planFormat'
import type { GoalResult } from '@/types/searchPlan'

const SHORT: Record<string, string> = {
  vacancies_reviewed: 'Vacantes',
  applications: 'Postulac.',
  contacts_identified: 'Contactos',
  messages_sent: 'Mensajes',
  new_conversations: 'Charlas',
  recruiters_approached: 'Reclutad.',
  companies_researched: 'Empresas',
  interviews: 'Entrevistas',
  hours: 'Horas',
}
const FILLS = Object.values(GRADIENTS).map((gradient) => gradient.replace('90deg', '0deg'))

/** Una columna por meta, llena hasta lo logrado; tocarla abre lo que la forma. */
export const GoalColumns: React.FC<{ goals: GoalResult[]; onOpen: (goal: GoalResult) => void }> = ({ goals, onOpen }) => (
  <ul className="grid grid-cols-4 sm:grid-cols-[repeat(auto-fit,minmax(64px,1fr))] lg:grid-cols-6 gap-x-2 gap-y-4">
    {goals.map((goal, index) => {
      const ratio = goal.target ? Math.min(goal.actual / goal.target, 1) : 0
      const name = METRIC_LABELS[goal.metric] ?? goal.metric
      return (
        <li key={goal.goal_id} className="min-w-0">
          <button
            type="button"
            onClick={() => onOpen(goal)}
            aria-label={`${name}: ${goal.actual} de ${goal.target}${goal.scope === 'period' ? ' en el periodo' : ''}. Ver registros`}
            className="w-full flex flex-col items-center gap-1"
          >
            <span className="text-sm font-semibold text-text tabular-nums whitespace-nowrap">
              {goal.actual}/{goal.target}
            </span>
            <span className="relative block w-9 h-28 rounded-lg bg-slate-500/15 overflow-hidden">
              <span
                className="absolute inset-x-0 bottom-0"
                style={{ height: `${ratio * 100}%`, background: FILLS[index % FILLS.length] }}
              />
            </span>
            <span className="text-[11px] text-text-secondary text-center leading-tight">
              {SHORT[goal.metric] ?? name}
              {goal.scope === 'period' && <span className="block">del periodo</span>}
            </span>
          </button>
        </li>
      )
    })}
  </ul>
)

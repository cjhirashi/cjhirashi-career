import React, { useState } from 'react'
import { Check } from 'lucide-react'
import { useCareerMutations } from '@/hooks/useCareerResource'
import type { CareerEntity } from '@/types/career'
import type { AgendaBlock, AgendaDay } from '@/types/searchPlan'
import { getErrorMessage } from '@/utils/errors'
import { IconAction, PlanCard, TextAction } from './PlanPieces'
import { WEEKDAYS, shortDate, todayCdmx } from './planFormat'

interface AgendaCardProps {
  planId: string
  agenda: AgendaDay[]
  editing: boolean
  onAdd?: () => void
  onEdit?: (block: CareerEntity) => void
  /** Solo los bloques de ese día, con opción de ver la semana completa. */
  onlyDate?: string
}

const BlockRow: React.FC<{
  block: AgendaBlock
  day: string
  canMark: boolean
  onToggle: () => void
  busy: boolean
  edit?: React.ReactNode
}> = ({ block, day, canMark, onToggle, busy, edit }) => (
  <li className="flex items-center gap-2 min-h-[44px] sm:min-h-[36px]">
    <div className="flex-1 min-w-0">
      <p className="text-sm text-text break-words">{block.activity}</p>
      <p className="text-text-secondary text-xs tabular-nums">
        {block.start} a {block.end}
      </p>
    </div>
    {edit}
    {block.is_blocked ? (
      <span className="text-text-secondary text-xs">Reservado</span>
    ) : (
      <button
        type="button"
        onClick={onToggle}
        disabled={busy || !canMark}
        aria-pressed={Boolean(block.log_id)}
        aria-label={`Hecho: ${block.activity}, ${shortDate(day)} ${block.start}`}
        className={`inline-flex items-center gap-1 min-h-[36px] px-3 rounded-full text-sm font-semibold whitespace-nowrap disabled:opacity-40 ${
          block.log_id ? 'bg-primary text-white' : 'text-primary'
        }`}
      >
        {block.log_id && <Check size={15} aria-hidden="true" />}
        Hecho
      </button>
    )}
  </li>
)

export const AgendaCard: React.FC<AgendaCardProps> = ({ planId, agenda, editing, onAdd, onEdit, onlyDate }) => {
  const [wholeWeek, setWholeWeek] = useState(false)
  const { createMutation, deleteMutation } = useCareerMutations('plan-block-logs')
  const [error, setError] = useState<string | null>(null)
  const today = todayCdmx()
  const oneDay = Boolean(onlyDate) && !wholeWeek
  const days = agenda.filter((day) => day.blocks.length > 0 && (!oneDay || day.date === onlyDate))
  const busy = createMutation.isPending || deleteMutation.isPending

  const toggle = (block: AgendaBlock, date: string) => {
    setError(null)
    const options = { onError: (err: unknown) => setError(getErrorMessage(err)) }
    if (block.log_id) deleteMutation.mutate(block.log_id, options)
    else createMutation.mutate({ block_id: block.block_id, date }, options)
  }

  const record = (block: AgendaBlock, weekday: number): CareerEntity =>
    ({
      id: block.block_id,
      plan_id: planId,
      weekday,
      start_time: block.start,
      end_time: block.end,
      activity: block.activity,
      is_blocked: block.is_blocked,
    }) as unknown as CareerEntity

  return (
    <PlanCard
      title={oneDay ? 'Bloques de hoy' : 'Agenda de la semana'}
      subtitle="Tus bloques; cada uno se marca con «Hecho»."
    >
      {error && (
        <p role="alert" className="text-red-600 dark:text-red-400 text-sm mb-2">
          {error}
        </p>
      )}
      {days.map((day) => (
        <div key={day.date} className="mb-2">
          <h3 className={`text-xs font-semibold ${day.date === today ? 'text-primary' : 'text-text-secondary'}`}>
            {WEEKDAYS[day.weekday]} {shortDate(day.date)}
            {day.date === today ? ' · hoy' : ''}
          </h3>
          <ul>
            {day.blocks.map((block) => (
              <BlockRow
                key={block.block_id}
                block={block}
                day={day.date}
                canMark={day.date <= today}
                busy={busy}
                onToggle={() => toggle(block, day.date)}
                edit={
                  editing ? (
                    <IconAction label={`Editar bloque ${block.activity}`} onClick={() => onEdit?.(record(block, day.weekday))} />
                  ) : undefined
                }
              />
            ))}
          </ul>
        </div>
      ))}
      <div className="flex items-center justify-between gap-2">
        <span className="text-text-secondary text-sm">
          {days.length === 0 ? (oneDay ? 'Hoy no hay bloques' : 'Sin bloques todavía') : ''}
        </span>
        {onlyDate && (
          <TextAction onClick={() => setWholeWeek((value) => !value)}>
            {wholeWeek ? 'Ver solo hoy' : 'Ver toda la semana'}
          </TextAction>
        )}
        {onAdd && <TextAction onClick={onAdd}>+ Bloque</TextAction>}
      </div>
    </PlanCard>
  )
}

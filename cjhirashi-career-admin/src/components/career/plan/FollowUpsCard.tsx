import React, { useState } from 'react'
import { useFkOptions } from '@/hooks/useFkOptions'
import { useCareerMutations } from '@/hooks/useCareerResource'
import type { CareerEntity } from '@/types/career'
import { getErrorMessage } from '@/utils/errors'
import { IconAction, PlanCard, TextAction } from './PlanPieces'
import { shortDate, todayCdmx } from './planFormat'

export const openFollowUps = (all: CareerEntity[]): CareerEntity[] =>
  all.filter((item) => !item.done_at).sort((a, b) => String(a.due_on).localeCompare(String(b.due_on)))

export const FollowUpsCard: React.FC<{
  followUps: CareerEntity[]
  editing: boolean
  onAdd: () => void
  onEdit?: (item: CareerEntity) => void
  /** Solo los que vencen hasta ese día (los vencidos entran). */
  until?: string
}> = ({ followUps, editing, onAdd, onEdit, until }) => {
  const open = openFollowUps(followUps).filter((item) => !until || String(item.due_on) <= until)
  const { options: contacts } = useFkOptions(
    open.some((item) => item.contact_id) ? 'networking-contacts' : undefined,
    'name',
  )
  const { updateMutation } = useCareerMutations('follow-ups')
  const [error, setError] = useState<string | null>(null)
  const today = todayCdmx()

  const markDone = (item: CareerEntity) => {
    setError(null)
    updateMutation.mutate(
      { id: item.id, payload: { done_at: new Date().toISOString() } },
      { onError: (err) => setError(getErrorMessage(err)) },
    )
  }

  return (
    <PlanCard
      title="Seguimientos"
      subtitle={until ? 'Los que vencen en la semana o ya vencieron.' : 'Pendientes con fecha límite.'}
      action={<TextAction onClick={onAdd}>+ Seguimiento</TextAction>}
    >
      {error && (
        <p role="alert" className="text-red-600 dark:text-red-400 text-sm mb-2">
          {error}
        </p>
      )}
      {open.length === 0 ? (
        <p className="text-text-secondary text-sm">{followUps.length === 0 ? 'Ninguno registrado' : 'Ninguno pendiente'}</p>
      ) : (
        <ul>
          {open.map((item) => {
            const overdue = String(item.due_on) < today
            const contact = contacts.find((option) => option.value === item.contact_id)?.label
            return (
              <li key={item.id} className="flex items-center gap-2 min-h-[44px]">
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-text break-words">{String(item.action)}</p>
                  <p className={`text-xs ${overdue ? 'text-amber-700 dark:text-amber-400 font-semibold' : 'text-text-secondary'}`}>
                    {overdue ? 'Vencido · ' : ''}
                    {shortDate(String(item.due_on))}
                    {contact ? ` · ${contact}` : ''}
                  </p>
                </div>
                {editing && <IconAction label={`Editar seguimiento ${String(item.action)}`} onClick={() => onEdit?.(item)} />}
                <TextAction
                  onClick={() => markDone(item)}
                  disabled={updateMutation.isPending}
                  aria-label={`Hecho: ${String(item.action)}`}
                >
                  Hecho
                </TextAction>
              </li>
            )
          })}
        </ul>
      )}
    </PlanCard>
  )
}

import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { PartDialog } from '@/components/career/plan/PartDialog'
import { PlanCard } from '@/components/career/plan/PlanPieces'
import { useCareerAll, useCareerList } from '@/hooks/useCareerResource'
import type { CareerEntity } from '@/types/career'
import { MessageActions } from './MessageActions'
import { SEARCH_FORMS } from './searchResources'

export const DraftsCard: React.FC = () => {
  const drafts = useCareerList<CareerEntity>('contact-interactions', {
    limit: 100,
    filters: { state: ['draft', 'approved'] },
  })
  const contacts = useCareerAll('networking-contacts', Boolean(drafts.data?.length))
  const [editing, setEditing] = useState<CareerEntity | null>(null)
  const rows = drafts.data ?? []

  return (
    <PlanCard title="Borradores por aprobar" subtitle="Mensajes que todavía no salen; no cuentan hasta enviarlos.">
      {rows.length === 0 && <p className="text-text-secondary text-sm">Ningún borrador pendiente</p>}
      <ul className="divide-y divide-slate-500/20">
        {rows.map((message) => {
          const name = String(contacts.data?.find((c) => c.id === message.contact_id)?.name ?? message.contact_id)
          return (
            <li key={message.id} className="py-2 first:pt-0">
              <div className="flex items-center justify-between gap-2">
                <Link to={`/search/networking/${String(message.contact_id)}`} className="text-sm font-semibold text-text min-w-0 break-words">
                  {name}
                </Link>
                <span className="text-text-secondary text-xs whitespace-nowrap">
                  {message.state === 'approved' ? 'Aprobado' : 'Borrador'}
                </span>
              </div>
              <p className="text-sm text-text-secondary line-clamp-3 whitespace-pre-line break-words">
                {String(message.content_sent ?? '') || 'Sin texto'}
              </p>
              <MessageActions id={String(message.id)} state={String(message.state)} name={name} onEdit={() => setEditing(message)} />
            </li>
          )
        })}
      </ul>
      {editing && <PartDialog config={SEARCH_FORMS.messageEdit} record={editing} onClose={() => setEditing(null)} />}
    </PlanCard>
  )
}

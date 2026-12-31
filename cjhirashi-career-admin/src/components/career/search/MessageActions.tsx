import React, { useState } from 'react'
import { TextAction } from '@/components/career/plan/PlanPieces'
import { useCareerMutations } from '@/hooks/useCareerResource'
import { getErrorMessage } from '@/utils/errors'
import { ErrorText } from './SearchPieces'

/** Aprobar o anotar como enviado. Career solo registra: nunca manda el mensaje. */
export const MessageActions: React.FC<{ id: string; state: string; name: string; onEdit?: () => void }> = ({
  id,
  state,
  name,
  onEdit,
}) => {
  const { updateMutation } = useCareerMutations('contact-interactions')
  const [error, setError] = useState<string | null>(null)
  const move = (next: 'approved' | 'sent') => {
    if (next === 'sent' && !window.confirm('¿Ya lo enviaste? Career solo lo anota; no envía nada.')) return
    setError(null)
    updateMutation.mutate({ id, payload: { state: next } }, { onError: (err) => setError(getErrorMessage(err)) })
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-end gap-x-4">
        {onEdit && (
          <TextAction onClick={onEdit} aria-label={`Editar mensaje para ${name}`} className="!text-text-secondary">
            Editar
          </TextAction>
        )}
        {state === 'draft' && (
          <TextAction onClick={() => move('approved')} disabled={updateMutation.isPending} aria-label={`Aprobar mensaje para ${name}`}>
            Aprobar
          </TextAction>
        )}
        {(state === 'draft' || state === 'approved') && (
          <TextAction onClick={() => move('sent')} disabled={updateMutation.isPending} aria-label={`Marcar enviado el mensaje para ${name}`}>
            Marcar enviado
          </TextAction>
        )}
      </div>
      <ErrorText>{error}</ErrorText>
    </div>
  )
}

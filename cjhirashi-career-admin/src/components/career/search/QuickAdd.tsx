import React, { useState } from 'react'
import { Plus } from 'lucide-react'
import { Modal } from '@/components/Modal'
import { PartDialog, PartRequest } from '@/components/career/plan/PartDialog'
import { IconAction } from '@/components/career/plan/PlanPieces'
import { SEARCH_FORMS } from './searchResources'

const OPTIONS: { label: string; request: PartRequest }[] = [
  { label: 'Vacante', request: { config: SEARCH_FORMS.vacancy } },
  { label: 'Contacto', request: { config: SEARCH_FORMS.contact } },
  { label: 'Mensaje', request: { config: SEARCH_FORMS.message, presetValues: { direction: 'out' }, defaults: { state: 'draft' } } },
]

/** «+»: registrar una vacante, un contacto o un mensaje sin salir de la semana. */
export const QuickAdd: React.FC = () => {
  const [choosing, setChoosing] = useState(false)
  const [request, setRequest] = useState<PartRequest | null>(null)

  return (
    <>
      <IconAction label="Registrar" icon={Plus} onClick={() => setChoosing(true)} />
      {choosing && (
        <Modal title="Registrar" onClose={() => setChoosing(false)} maxWidth="max-w-xs">
          <ul>
            {OPTIONS.map((option) => (
              <li key={option.label}>
                <button
                  type="button"
                  className="w-full text-left min-h-[48px] text-base text-text"
                  onClick={() => {
                    setChoosing(false)
                    setRequest(option.request)
                  }}
                >
                  {option.label}
                </button>
              </li>
            ))}
          </ul>
        </Modal>
      )}
      {request && <PartDialog {...request} onClose={() => setRequest(null)} />}
    </>
  )
}

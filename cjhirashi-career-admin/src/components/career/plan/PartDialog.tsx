import React, { useState } from 'react'
import { Modal } from '@/components/Modal'
import { ResourceForm } from '@/components/career/ResourceForm'
import type { ResourceConfig } from '@/config/careerResources'
import { useCareerMutations } from '@/hooks/useCareerResource'
import type { CareerEntity } from '@/types/career'
import { getErrorMessage } from '@/utils/errors'

export interface PartRequest {
  config: ResourceConfig
  /** Sin registro se da de alta uno nuevo. */
  record?: CareerEntity
  presetValues?: Record<string, unknown>
  /** true: guardar crea otro registro en vez de modificar el abierto. */
  saveAsNew?: (payload: Record<string, unknown>) => Record<string, unknown> | null
}

/** Alta, edición y borrado de una parte del plan en una ventana. */
export const PartDialog: React.FC<PartRequest & { onClose: () => void }> = ({
  config,
  record,
  presetValues,
  saveAsNew,
  onClose,
}) => {
  const { createMutation, updateMutation, deleteMutation } = useCareerMutations(config.key)
  const [error, setError] = useState<string | null>(null)
  const done = { onSuccess: onClose, onError: (err: unknown) => setError(getErrorMessage(err)) }
  const noun = config.labelSingular.toLowerCase()
  const title = record ? `Editar ${noun}` : `${config.genderFeminine ? 'Nueva' : 'Nuevo'} ${noun}`

  const save = (payload: Record<string, unknown>) => {
    setError(null)
    if (!record) return createMutation.mutate(payload, done)
    const copy = saveAsNew?.(payload)
    if (copy) return createMutation.mutate(copy, done)
    updateMutation.mutate({ id: record.id, payload }, done)
  }

  const remove = () => {
    if (!record || !window.confirm(`¿Eliminar ${config.genderFeminine ? 'esta' : 'este'} ${noun}?`)) return
    deleteMutation.mutate(record.id, done)
  }

  return (
    <Modal title={title} onClose={onClose} maxWidth="max-w-md">
      {error && (
        <p role="alert" className="text-red-600 dark:text-red-400 text-sm mb-3">
          {error}
        </p>
      )}
      <ResourceForm
        config={config}
        initialValues={record ?? { scope: 'week' }}
        presetValues={presetValues}
        onSubmit={save}
        onCancel={onClose}
        isSubmitting={createMutation.isPending || updateMutation.isPending}
        layout="stacked"
      />
      {record && (
        <button type="button" onClick={remove} className="text-red-600 dark:text-red-400 text-sm font-medium min-h-[44px]">
          Eliminar
        </button>
      )}
    </Modal>
  )
}

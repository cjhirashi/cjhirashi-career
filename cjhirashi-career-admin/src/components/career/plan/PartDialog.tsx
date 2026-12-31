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
  /** Valores con los que abre un registro nuevo. */
  defaults?: Record<string, unknown>
  title?: string
  note?: React.ReactNode
  submitLabel?: string
  canDelete?: boolean
}

/**
 * Lo que viaja a la API: al crear, un campo vacío no se envía (rige el valor por
 * omisión), y la hora escrita en el navegador sale con su zona.
 */
export const toRequest = (config: ResourceConfig, payload: Record<string, unknown>, creating: boolean) => {
  const out = { ...payload }
  for (const field of config.fields) {
    if (field.type === 'datetime' && out[field.name]) out[field.name] = new Date(String(out[field.name])).toISOString()
  }
  return creating ? Object.fromEntries(Object.entries(out).filter(([, value]) => value !== null)) : out
}

/** Alta, edición y borrado de una parte del plan en una ventana. */
export const PartDialog: React.FC<PartRequest & { onClose: () => void }> = ({
  config,
  record,
  presetValues,
  saveAsNew,
  defaults,
  title: customTitle,
  note,
  submitLabel,
  canDelete = true,
  onClose,
}) => {
  const { createMutation, updateMutation, deleteMutation } = useCareerMutations(config.key)
  const [error, setError] = useState<string | null>(null)
  const done = { onSuccess: onClose, onError: (err: unknown) => setError(getErrorMessage(err)) }
  const noun = config.labelSingular.toLowerCase()
  const title = customTitle ?? (record ? `Editar ${noun}` : `${config.genderFeminine ? 'Nueva' : 'Nuevo'} ${noun}`)

  const save = (values: Record<string, unknown>) => {
    setError(null)
    const payload = toRequest(config, values, !record)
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
      {note}
      <ResourceForm
        config={config}
        initialValues={record ?? { scope: 'week', ...defaults }}
        submitLabel={submitLabel}
        presetValues={presetValues}
        onSubmit={save}
        onCancel={onClose}
        isSubmitting={createMutation.isPending || updateMutation.isPending}
        layout="stacked"
      />
      {record && canDelete && (
        <button type="button" onClick={remove} className="text-red-600 dark:text-red-400 text-sm font-medium min-h-[44px]">
          Eliminar
        </button>
      )}
    </Modal>
  )
}

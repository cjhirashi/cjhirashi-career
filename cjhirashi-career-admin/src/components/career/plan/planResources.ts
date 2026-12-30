import type { FieldConfig, ResourceConfig } from '@/config/careerResources'
import { METRIC_LABELS, WEEKDAYS } from './planFormat'

const part = (
  key: string,
  labelSingular: string,
  genderFeminine: boolean,
  fields: FieldConfig[],
): ResourceConfig => ({ key, label: labelSingular, labelSingular, genderFeminine, columns: [], fields })

/** Formularios de las partes de un plan; `plan_id` entra como valor fijo. */
export const PLAN_PARTS = {
  goal: part('plan-goals', 'Meta', true, [
    {
      name: 'metric',
      label: 'Qué se cuenta',
      type: 'select',
      required: true,
      options: Object.entries(METRIC_LABELS).map(([value, label]) => ({ value, label })),
    },
    {
      name: 'scope',
      label: 'Se mide',
      type: 'select',
      required: true,
      options: [
        { value: 'week', label: 'Cada semana' },
        { value: 'period', label: 'En todo el periodo' },
      ],
    },
    { name: 'target', label: 'Meta', type: 'number', required: true },
  ]),
  channel: part('plan-channels', 'Canal', false, [
    { name: 'name', label: 'Nombre', type: 'text', required: true },
    { name: 'weekly_hours', label: 'Horas por semana', type: 'number', required: true },
    { name: 'position', label: 'Orden', type: 'number' },
  ]),
  block: part('plan-blocks', 'Bloque', false, [
    {
      name: 'weekday',
      label: 'Día',
      type: 'select',
      required: true,
      options: WEEKDAYS.map((label, index) => ({ value: String(index), label })),
    },
    { name: 'start_time', label: 'Desde', type: 'time', required: true },
    { name: 'end_time', label: 'Hasta', type: 'time', required: true },
    { name: 'activity', label: 'Actividad', type: 'text', required: true },
    { name: 'is_blocked', label: 'Reservado (no suma horas)', type: 'boolean' },
  ]),
  company: part('plan-companies', 'Empresa', true, [
    {
      name: 'target_company_id',
      label: 'Empresa',
      type: 'fk-select',
      required: true,
      fkResource: 'target-companies',
      fkLabelField: 'company_name',
    },
    { name: 'priority', label: 'Prioridad', type: 'number' },
  ]),
  followUp: part('follow-ups', 'Seguimiento', false, [
    { name: 'action', label: 'Qué hacer', type: 'text', required: true },
    { name: 'due_on', label: 'Fecha límite', type: 'date', required: true },
    { name: 'contact_id', label: 'Contacto', type: 'fk-select', fkResource: 'networking-contacts', fkLabelField: 'name' },
    {
      name: 'application_id',
      label: 'Postulación',
      type: 'fk-select',
      fkResource: 'applications',
      fkLabelField: 'company',
      helpText: 'Indica un contacto o una postulación.',
    },
  ]),
}

/** Al editar solo se ofrece lo que la API deja cambiar. */
const without = (config: ResourceConfig, ...names: string[]): ResourceConfig => ({
  ...config,
  fields: config.fields.filter((field) => !names.includes(field.name)),
})

export const PLAN_PART_EDITS = {
  company: without(PLAN_PARTS.company, 'target_company_id'),
  followUp: without(PLAN_PARTS.followUp, 'contact_id', 'application_id'),
}

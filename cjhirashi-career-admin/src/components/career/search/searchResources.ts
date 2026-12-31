import { CAREER_RESOURCES, FieldConfig, ResourceConfig } from '@/config/careerResources'

const form = (
  key: string,
  labelSingular: string,
  genderFeminine: boolean,
  fields: FieldConfig[],
): ResourceConfig => ({ key, label: labelSingular, labelSingular, genderFeminine, columns: [], fields })

/** Campos ya definidos en la ficha del recurso, en el orden pedido. */
const pick = (key: string, ...names: string[]): FieldConfig[] =>
  names.map((name) => {
    const field = CAREER_RESOURCES[key].fields.find((entry) => entry.name === name)
    if (!field) throw new Error(`Campo desconocido: ${key}.${name}`)
    return field
  })

const contact: FieldConfig = {
  name: 'contact_id',
  label: 'Contacto',
  type: 'fk-select',
  required: true,
  fkResource: 'networking-contacts',
  fkLabelField: 'name',
}
const channel: FieldConfig = { name: 'channel', label: 'Medio', type: 'creatable-select' }
const messageState: FieldConfig = {
  name: 'state',
  label: 'Estado del mensaje',
  type: 'select',
  required: true,
  options: [
    { value: 'draft', label: 'Borrador' },
    { value: 'approved', label: 'Aprobado, sin enviar' },
    { value: 'sent', label: 'Ya lo envié' },
  ],
}
const messageText: FieldConfig = { name: 'content_sent', label: 'Mensaje', type: 'textarea', required: true, fullWidth: true }
const discardReason: FieldConfig = { name: 'discard_reason', label: 'Por qué se descartó', type: 'textarea', fullWidth: true }

export const SEARCH_FORMS = {
  vacancy: form('vacancies', 'Vacante', true, [
    ...pick('vacancies', 'company', 'exact_role', 'vacancy_url', 'source', 'fit_percentage', 'found_date', 'location'),
    ...pick('vacancies', 'work_modality', 'contact_id', 'evaluation'),
    discardReason,
  ]),
  discard: form('vacancies', 'Vacante', true, [{ ...discardReason, required: true }]),
  application: form('applications', 'Postulación', true, [
    {
      name: 'channel',
      label: 'Por dónde postulaste',
      type: 'select',
      options: [
        { value: 'cold', label: 'En frío (portal o sitio)' },
        { value: 'relational', label: 'Por un contacto' },
        { value: 'recruiter', label: 'Con un reclutador' },
        { value: 'inbound', label: 'Me buscaron' },
      ],
    },
    {
      name: 'applied_at',
      label: 'Cuándo (vacío: ahora)',
      type: 'datetime',
    },
    ...pick('applications', 'recruiter_contact_id', 'cv_version_id', 'cover_letter_version_id'),
  ]),
  contact: form('networking-contacts', 'Contacto', false, [
    ...pick('networking-contacts', 'name', 'role_title', 'company_or_specialty', 'role_category'),
    ...pick('networking-contacts', 'linkedin_url', 'email', 'how_originated'),
  ]),
  message: form('contact-interactions', 'Mensaje', false, [contact, channel, messageState, messageText]),
  messageEdit: form('contact-interactions', 'Mensaje', false, [channel, messageState, messageText]),
  reply: form('contact-interactions', 'Respuesta', true, [
    contact,
    channel,
    { name: 'interaction_at', label: 'Cuándo llegó (vacío: ahora)', type: 'datetime' },
    { name: 'response_received', label: 'Lo que contestó', type: 'textarea', required: true, fullWidth: true },
  ]),
  closeWeek: form('plan-weeks', 'Semana', true, [
    { name: 'review', label: 'Qué pasó en la semana', type: 'textarea', fullWidth: true },
    { name: 'adjustments', label: 'Qué cambia la siguiente', type: 'textarea', fullWidth: true },
  ]),
}

export const CHANNEL_LABELS: Record<string, string> = {
  cold: 'En frío',
  relational: 'Por un contacto',
  recruiter: 'Con reclutador',
  inbound: 'Me buscaron',
  sin_canal: 'Sin canal anotado',
}

export const CONVERSATION_LABELS: Record<string, string> = {
  replied: 'Respondió',
  drafted: 'Borrador',
  sent: 'Enviado',
  none: 'Sin mensajes',
}

import React from 'react'
import { Link } from 'react-router-dom'
import { Modal } from '@/components/Modal'
import { shortDate } from '@/components/career/plan/planFormat'
import { useCareerAll } from '@/hooks/useCareerResource'
import type { CareerEntity } from '@/types/career'
import { getErrorMessage } from '@/utils/errors'

/** De qué recurso son los ids de cada meta y de cada aviso de la semana. */
export const RECORD_SOURCES: Record<string, string> = {
  vacancies_reviewed: 'vacancies',
  applications: 'applications',
  contacts_identified: 'networking-contacts',
  messages_sent: 'contact-interactions',
  new_conversations: 'networking-contacts',
  recruiters_approached: 'networking-contacts',
  companies_researched: 'target-companies',
  interviews: 'interviews',
  hours: 'plan-block-logs',
  below_min_fit: 'applications',
  without_fit: 'applications',
  without_contact: 'applications',
  vacancy_without_application: 'vacancies',
  message_without_state: 'contact-interactions',
  follow_up_overdue: 'follow-ups',
  channels_over_capacity: 'plan-channels',
}

const NEEDS: Record<string, string[]> = {
  applications: ['vacancies'],
  interviews: ['applications', 'vacancies'],
  'contact-interactions': ['networking-contacts'],
  'plan-block-logs': ['plan-blocks'],
}

type Lookup = (resource: string, id: unknown) => CareerEntity | undefined

const vacancyName = (vacancy?: CareerEntity) => (vacancy ? `${String(vacancy.company)} · ${String(vacancy.exact_role)}` : '')
const day = (value: unknown) => (value ? shortDate(String(value)) : '')

/** Título, segunda línea y destino de un registro. */
const describe = (resource: string, row: CareerEntity, find: Lookup): [string, string, string | null] => {
  const own = `/career/${resource}/${row.id}`
  switch (resource) {
    case 'vacancies':
      return [vacancyName(row), day(row.found_date), own]
    case 'applications':
      return [vacancyName(find('vacancies', row.vacancy_id)) || String(row.vacancy_id), day(row.applied_at), own]
    case 'networking-contacts':
      return [String(row.name), String(row.company_or_specialty ?? ''), `/search/networking/${row.id}`]
    case 'contact-interactions':
      return [
        String(find('networking-contacts', row.contact_id)?.name ?? row.contact_id),
        String(row.content_sent ?? row.response_received ?? ''),
        `/search/networking/${String(row.contact_id)}`,
      ]
    case 'target-companies':
      return [String(row.company_name), day(row.last_researched_at), own]
    case 'interviews': {
      const application = find('applications', row.application_id)
      const vacancy = find('vacancies', application?.vacancy_id)
      return [vacancyName(vacancy) || String(row.application_id), day(row.scheduled_at), own]
    }
    case 'plan-block-logs':
      return [String(find('plan-blocks', row.block_id)?.activity ?? row.block_id), `${day(row.date)} · ${String(row.minutes)} min`, null]
    case 'plan-channels':
      return [String(row.name), `${String(row.weekly_hours)} h por semana`, null]
    case 'follow-ups':
      return [String(row.action), day(row.due_on), null]
    default:
      return [String(row.name ?? row.id), '', null]
  }
}

/** Los registros que forman una cifra, uno por uno. */
export const RecordsDialog: React.FC<{ title: string; kind: string; ids: string[]; onClose: () => void }> = ({
  title,
  kind,
  ids,
  onClose,
}) => {
  const resource = RECORD_SOURCES[kind]
  const main = useCareerAll(resource)
  const [first, second] = NEEDS[resource] ?? []
  const extra = useCareerAll(first ?? resource, Boolean(first))
  const more = useCareerAll(second ?? resource, Boolean(second))
  const find: Lookup = (name, id) =>
    (name === first ? extra.data : name === second ? more.data : main.data)?.find((row) => row.id === id)
  const wanted = new Set(ids)
  const rows = (main.data ?? []).filter((row) => wanted.has(String(row.id)))
  const failed = [main, extra, more].find((query) => query.isError)

  return (
    <Modal title={title} onClose={onClose} maxWidth="max-w-md">
      {failed && <p role="alert" className="text-red-600 dark:text-red-400 text-sm">{getErrorMessage(failed.error)}</p>}
      {main.isLoading && <p className="text-text-secondary text-sm">Cargando...</p>}
      {ids.length === 0 && <p className="text-text-secondary text-sm">Todavía no hay registros que cuenten aquí.</p>}
      <ul className="divide-y divide-slate-500/20">
        {rows.map((row) => {
          const [name, detail, to] = describe(resource, row, find)
          const body = (
            <>
              <span className="block text-sm text-text break-words">{name}</span>
              {detail && <span className="block text-xs text-text-secondary line-clamp-2 break-words">{detail}</span>}
            </>
          )
          return (
            <li key={row.id}>
              {to ? (
                <Link to={to} className="block py-2.5">
                  {body}
                </Link>
              ) : (
                <div className="py-2.5">{body}</div>
              )}
            </li>
          )
        })}
      </ul>
    </Modal>
  )
}

import React, { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, ChevronRight, Plus } from 'lucide-react'
import { PartDialog, PartRequest } from '@/components/career/plan/PartDialog'
import { IconAction, TextAction } from '@/components/career/plan/PlanPieces'
import { shortDate, todayCdmx } from '@/components/career/plan/planFormat'
import { MessageActions } from '@/components/career/search/MessageActions'
import { ErrorText, SearchInput, SearchPage, Segments } from '@/components/career/search/SearchPieces'
import { CONVERSATION_LABELS, SEARCH_FORMS } from '@/components/career/search/searchResources'
import { LoadingSpinner } from '@/components/LoadingSpinner'
import { useCareerAll, useCareerList } from '@/hooks/useCareerResource'
import type { CareerEntity } from '@/types/career'
import { getErrorMessage } from '@/utils/errors'

const ORDER = ['replied', 'drafted', 'sent', 'none']
const stateOf = (contact: CareerEntity) => String(contact.conversation_state ?? 'none')

export interface Turn {
  key: string
  message: CareerEntity
  incoming: boolean
  text: string
  label: string
  when: string | null
}

const STATE_LABELS: Record<string, string> = {
  draft: 'Borrador',
  approved: 'Aprobado, sin enviar',
  sent: 'Enviado',
  discarded: 'Descartado',
}

/** Lo que aún se puede corregir: borradores, aprobados y mensajes viejos sin estado claro. */
const isEditable = (turn: Turn) =>
  !turn.incoming && turn.message.kind !== 'comment' && ['draft', 'approved', ''].includes(String(turn.message.state ?? ''))

/** Un mensaje viejo que se marca enviado conserva su fecha; sin esto contaría en la semana de hoy. */
const editRequest = (message: CareerEntity): PartRequest => ({
  config: SEARCH_FORMS.messageEdit,
  record: message,
  presetValues: !message.state && message.interaction_at ? { sent_at: message.interaction_at } : undefined,
})

const momentOf = (message: CareerEntity) =>
  String(message.sent_at ?? message.interaction_at ?? message.created_at ?? '')

/** La conversación en orden; una respuesta anotada en el propio envío es su propio turno. */
export const conversation = (messages: CareerEntity[]): Turn[] =>
  [...messages]
    .sort((a, b) => momentOf(a).localeCompare(momentOf(b)))
    .flatMap((message) => {
      const incoming = message.direction === 'in'
      const base = { message, when: momentOf(message) || null }
      const turns: Turn[] = [
        {
          ...base,
          key: String(message.id),
          incoming,
          text: String((incoming ? (message.response_received ?? message.content_sent) : message.content_sent) ?? ''),
          label: incoming
            ? 'Respuesta'
            : message.kind === 'comment'
              ? 'Comentario'
              : (STATE_LABELS[String(message.state)] ?? 'Sin estado claro'),
        },
      ]
      if (!incoming && String(message.response_received ?? '').trim()) {
        turns.push({ ...base, key: `${message.id}-reply`, incoming: true, text: String(message.response_received), label: 'Respuesta' })
      }
      return turns
    })

const Conversation: React.FC<{ contact: CareerEntity; open: (request: PartRequest) => void }> = ({ contact, open }) => {
  const messages = useCareerList<CareerEntity>('contact-interactions', { limit: 100, filters: { contact_id: contact.id } })
  const turns = conversation(messages.data ?? [])
  const name = String(contact.name)
  const about = [contact.role_title, contact.company_or_specialty].filter(Boolean).map(String).join(' · ')
  const preset = { contact_id: contact.id }

  return (
    <SearchPage title={name}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 mb-1">
        <Link to="/search/networking" className="inline-flex items-center gap-1 min-h-[44px] text-sm text-text-secondary">
          <ArrowLeft size={15} aria-hidden="true" /> Networking
        </Link>
        <div className="flex items-center gap-x-4">
          <Link to={`/career/networking-contacts/${contact.id}`} className="inline-flex items-center min-h-[44px] text-sm font-semibold text-text-secondary">
            Ficha
          </Link>
          <TextAction onClick={() => open({ config: SEARCH_FORMS.reply, presetValues: { ...preset, direction: 'in' } })}>
            + Respuesta
          </TextAction>
          <TextAction
            onClick={() => open({ config: SEARCH_FORMS.message, presetValues: { ...preset, direction: 'out' }, defaults: { state: 'draft' } })}
          >
            + Mensaje
          </TextAction>
        </div>
      </div>
      {about && <p className="text-sm text-text-secondary mb-3 break-words">{about}</p>}
      <ErrorText>{messages.isError ? getErrorMessage(messages.error) : null}</ErrorText>
      {messages.isLoading && <LoadingSpinner fullScreen={false} message="Cargando conversación..." />}
      {!messages.isLoading && turns.length === 0 && <p className="text-text-secondary text-sm">Sin mensajes todavía.</p>}
      <ol className="space-y-2 max-w-2xl">
        {turns.map((turn) => (
          <li key={turn.key} className={`flex ${turn.incoming ? 'justify-start' : 'justify-end'}`}>
            <div
              className={`card p-3 max-w-[88%] min-w-0 ${turn.incoming ? '' : 'bg-primary-light'} ${
                turn.label === 'Borrador' ? 'border-dashed' : ''
              }`}
            >
              <p className="text-xs text-text-secondary">
                <span className="font-semibold">{turn.label}</span>
                {turn.when ? ` · ${shortDate(todayCdmx(new Date(turn.when)))}` : ''}
                {turn.message.channel ? ` · ${String(turn.message.channel)}` : ''}
              </p>
              <p className="text-sm text-text whitespace-pre-line break-words mt-1">{turn.text || 'Sin texto'}</p>
              {isEditable(turn) && (
                <MessageActions
                  id={String(turn.message.id)}
                  state={String(turn.message.state ?? '')}
                  name={name}
                  onEdit={() => open(editRequest(turn.message))}
                />
              )}
            </div>
          </li>
        ))}
      </ol>
    </SearchPage>
  )
}

export const NetworkingPage: React.FC = () => {
  const { contactId } = useParams<{ contactId?: string }>()
  const navigate = useNavigate()
  const contacts = useCareerAll('networking-contacts')
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [dialog, setDialog] = useState<PartRequest | null>(null)

  const all = contacts.data ?? []
  const current = contactId ? all.find((contact) => contact.id === contactId) : undefined
  const text = search.trim().toLowerCase()
  const shown = all
    .filter((c) => filter === 'all' || stateOf(c) === filter)
    .filter((c) => !text || `${String(c.name)} ${String(c.company_or_specialty ?? '')}`.toLowerCase().includes(text))
    .sort((a, b) => ORDER.indexOf(stateOf(a)) - ORDER.indexOf(stateOf(b)) || String(a.name).localeCompare(String(b.name)))
  const modal = dialog && <PartDialog {...dialog} onClose={() => setDialog(null)} />

  if (current) {
    return (
      <>
        <Conversation contact={current} open={setDialog} />
        {modal}
      </>
    )
  }

  return (
    <SearchPage
      title="Networking"
      action={<IconAction label="Nuevo contacto" icon={Plus} onClick={() => setDialog({ config: SEARCH_FORMS.contact })} />}
    >
      <ErrorText>{contacts.isError ? getErrorMessage(contacts.error) : null}</ErrorText>
      {contactId && !contacts.isLoading && <ErrorText>Ese contacto no existe.</ErrorText>}
      <div className="space-y-2 mb-3">
        <Segments
          label="Conversación"
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all', label: 'Todos', count: all.length },
            ...ORDER.map((state) => ({
              value: state,
              label: CONVERSATION_LABELS[state],
              count: all.filter((c) => stateOf(c) === state).length,
            })),
          ]}
        />
        <SearchInput value={search} onChange={setSearch} label="Buscar nombre o empresa" />
      </div>
      {contacts.isLoading && <LoadingSpinner fullScreen={false} message="Cargando contactos..." />}
      {!contacts.isLoading && shown.length === 0 && <p className="text-text-secondary text-sm">No hay contactos aquí.</p>}
      <ul className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2">
        {shown.map((contact) => (
          <li key={contact.id} className="card min-w-0">
            <button
              type="button"
              onClick={() => navigate(`/search/networking/${contact.id}`)}
              className="w-full flex items-center gap-2 p-3 text-left min-h-[56px]"
            >
              <span className="flex-1 min-w-0">
                <span className="block text-sm font-semibold text-text break-words">{String(contact.name)}</span>
                <span className="block text-xs text-text-secondary break-words">
                  {[contact.role_title, contact.company_or_specialty].filter(Boolean).map(String).join(' · ')}
                </span>
              </span>
              <span className="text-xs text-text-secondary whitespace-nowrap">{CONVERSATION_LABELS[stateOf(contact)]}</span>
              <ChevronRight size={16} className="text-text-secondary flex-shrink-0" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
      {modal}
    </SearchPage>
  )
}

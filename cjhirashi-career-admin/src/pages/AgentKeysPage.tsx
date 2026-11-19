import React, { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, KeyRound, Plus } from 'lucide-react'
import { agentKeysApi, AgentKey, CreatedAgentKey } from '@/api/agentKeys'
import { ConnectAgentGuide } from '@/components/agentKeys/ConnectAgentGuide'
import { LoadingSpinner } from '@/components/LoadingSpinner'
import { Modal } from '@/components/Modal'
import { SectionViewTabs } from '@/components/SectionViewTabs'
import { getErrorMessage } from '@/utils/errors'

const MAX_LABEL = 64
const AGENT_ID = /^[a-z0-9][a-z0-9-]{0,31}$/
const QUERY_KEY = ['agent-keys']

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString('es-MX', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'America/Mexico_City' })

type Tab = 'list' | 'main'

/** API keys para conectar agentes de IA externos a la API de career (spec 012). */
export const AgentKeysPage: React.FC = () => {
  const queryClient = useQueryClient()
  const [tab, setTab] = useState<Tab>('list')
  const [creating, setCreating] = useState(false)
  const [label, setLabel] = useState('')
  const [agentId, setAgentId] = useState('')
  const [createError, setCreateError] = useState<string | null>(null)
  const [created, setCreated] = useState<CreatedAgentKey | null>(null)
  const [copied, setCopied] = useState(false)
  const [revoking, setRevoking] = useState<AgentKey | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const { data: keys, isLoading, isError, refetch } = useQuery({ queryKey: QUERY_KEY, queryFn: agentKeysApi.list })

  const createMutation = useMutation({
    mutationFn: ({ name, agent }: { name: string; agent?: string }) => agentKeysApi.create(name, agent),
    onSuccess: (key) => {
      setCreated(key)
      setCopied(false)
      closeForm()
      void queryClient.invalidateQueries({ queryKey: QUERY_KEY })
    },
    onError: (err) => {
      const status = (err as { response?: { status?: number } }).response?.status
      setCreateError(
        status === 409
          ? 'Ya tienes una API key activa con ese nombre. Usa otro.'
          : status === 422
            ? 'El nombre o el id del agente no son válidos.'
            : getErrorMessage(err)
      )
    },
  })

  const revokeMutation = useMutation({
    mutationFn: (key: AgentKey) => agentKeysApi.revoke(key.id),
    onSuccess: () => {
      setRevoking(null)
      void queryClient.invalidateQueries({ queryKey: QUERY_KEY })
    },
    onError: (_err, key) => {
      setRevoking(null)
      setNotice(`No se pudo revocar «${key.label}». Inténtalo de nuevo.`)
    },
  })

  function closeForm() {
    setCreating(false)
    setCreateError(null)
    setLabel('')
    setAgentId('')
  }

  function submitCreate(e: React.FormEvent) {
    e.preventDefault()
    setCreateError(null)
    const name = label.trim()
    const agent = agentId.trim()
    if (!name) return setCreateError('Escribe un nombre para la key.')
    if (name.length > MAX_LABEL) return setCreateError(`El nombre no puede superar los ${MAX_LABEL} caracteres.`)
    if (agent && !AGENT_ID.test(agent)) {
      return setCreateError('El agente debe ser un id corto en minúsculas, números o guiones (p. ej. aira).')
    }
    createMutation.mutate({ name, agent: agent || undefined })
  }

  function copySecret(secret: string) {
    navigator.clipboard
      .writeText(secret)
      .then(() => setCopied(true))
      .catch(() => undefined)
  }

  const active = (keys ?? []).filter((k) => !k.revoked_at)
  const revoked = (keys ?? []).filter((k) => k.revoked_at)

  const keyCard = (k: AgentKey) => (
    <li key={k.id} className={`card hover:!transform-none ${k.revoked_at ? 'opacity-70' : ''}`}>
      <div className="card-body space-y-3">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex-shrink-0 text-primary" aria-hidden="true">
            <KeyRound size={20} />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="font-semibold text-text break-words">{k.label}</h3>
            <p className="text-xs text-text-secondary mt-1">
              Creada el {fmtDate(k.created_at)} · Último uso: {k.last_used_at ? fmtDate(k.last_used_at) : 'nunca'}
            </p>
          </div>
          <span className={k.revoked_at ? 'badge badge-error' : 'badge badge-success'}>
            {k.revoked_at ? 'Revocada' : 'Activa'}
          </span>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="badge badge-slate">
            Agente: {k.agent_id ? <code>{k.agent_id}</code> : 'sin identificar'}
          </span>
          {!k.revoked_at && (
            <button
              type="button"
              className="btn-secondary min-h-[40px] text-red-600 dark:text-red-400"
              aria-label={`Revocar ${k.label}`}
              onClick={() => setRevoking(k)}
            >
              Revocar
            </button>
          )}
        </div>
      </div>
    </li>
  )

  return (
    <div>
      <div className="mb-6 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-3xl font-bold text-text">API keys de agentes</h1>
          <p className="text-text-secondary mt-2">
            Conecta agentes de IA externos (Claude, ChatGPT, Gemini, n8n…) a la API de tu portafolio. Cada key actúa con tu
            cuenta y solo alcanza los datos de carrera y la subida de archivos.
          </p>
        </div>
        {tab === 'list' && !creating && (
          <button
            type="button"
            className="btn-primary min-h-[44px] sm:flex-shrink-0"
            onClick={() => {
              setCreating(true)
              setCreateError(null)
            }}
          >
            <Plus size={16} aria-hidden="true" /> Crear API key
          </button>
        )}
      </div>

      <SectionViewTabs
        views={[
          { key: 'list', label: `Mis API keys${keys ? ` (${active.length})` : ''}` },
          { key: 'main', label: 'Cómo conectar un agente' },
        ]}
        activeKey={tab}
        interactiveKeys={['list', 'main']}
        showLabels
        onSelect={(key) => setTab(key as Tab)}
      />

      {tab === 'main' && <ConnectAgentGuide />}

      {tab === 'list' && (
        <div className="space-y-4">
          {notice && (
            <p role="alert" className="p-4 rounded-lg border border-border text-sm text-text">
              {notice}
            </p>
          )}

          {created && (
            <div className="card hover:!transform-none" role="group" aria-label="Nueva API key">
              <div className="card-body space-y-3">
                <h2 className="text-lg font-semibold text-text flex items-center gap-2">
                  <Check size={18} className="text-primary flex-shrink-0" aria-hidden="true" /> API key creada
                </h2>
                <p className="text-sm text-text-secondary">
                  Cópiala ahora: por seguridad <strong>no se volverá a mostrar</strong>.
                </p>
                <code className="block p-3 rounded-xl border border-border bg-glass text-sm break-all select-all">
                  {created.key}
                </code>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="btn-primary min-h-[44px]" onClick={() => copySecret(created.key)}>
                    {copied ? 'Copiado' : 'Copiar'}
                  </button>
                  <button type="button" className="btn-secondary min-h-[44px]" onClick={() => setCreated(null)}>
                    Entendido
                  </button>
                  <button type="button" className="btn-secondary min-h-[44px]" onClick={() => setTab('main')}>
                    Ver cómo conectar un agente
                  </button>
                </div>
              </div>
            </div>
          )}

          {creating && (
            <form className="card hover:!transform-none" aria-label="Nueva API key" onSubmit={submitCreate}>
              <div className="card-body">
                <h2 className="text-lg font-semibold text-text mb-4">Nueva API key</h2>
                {createError && (
                  <p role="alert" className="mb-4 p-3 rounded-lg border border-border text-sm text-text">
                    {createError}
                  </p>
                )}
                <div className="form-group">
                  <label htmlFor="ak-label" className="form-label">Nombre de la key</label>
                  <input
                    id="ak-label"
                    className="input-field"
                    autoFocus
                    value={label}
                    maxLength={MAX_LABEL}
                    placeholder="op-chatgpt"
                    onChange={(e) => setLabel(e.target.value)}
                  />
                  <p className="text-xs text-text-muted mt-1">Para distinguirla en la lista: el agente o la plataforma.</p>
                </div>
                <div className="form-group">
                  <label htmlFor="ak-agent" className="form-label">Agente (opcional)</label>
                  <input
                    id="ak-agent"
                    className="input-field"
                    value={agentId}
                    maxLength={32}
                    placeholder="aira"
                    onChange={(e) => setAgentId(e.target.value)}
                  />
                  <p className="text-xs text-text-muted mt-1">Id corto en minúsculas, números o guiones.</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="submit" className="btn-primary min-h-[44px]" disabled={createMutation.isPending}>
                    Crear
                  </button>
                  <button type="button" className="btn-secondary min-h-[44px]" disabled={createMutation.isPending} onClick={closeForm}>
                    Cancelar
                  </button>
                </div>
              </div>
            </form>
          )}

          {isLoading && <LoadingSpinner fullScreen={false} message="Cargando…" />}

          {isError && (
            <div role="alert" className="p-4 rounded-lg border border-border text-sm text-text flex flex-wrap items-center gap-3">
              No se pudieron cargar las API keys.
              <button type="button" className="btn-secondary min-h-[40px]" onClick={() => void refetch()}>
                Reintentar
              </button>
            </div>
          )}

          {keys && keys.length === 0 && !creating && (
            <div className="card hover:!transform-none">
              <div className="card-body text-center py-10">
                <KeyRound size={28} className="mx-auto mb-3 text-text-muted" aria-hidden="true" />
                <p className="text-text">Aún no tienes API keys.</p>
                <p className="text-sm text-text-secondary mt-1">Crea una para conectar un agente a tu API.</p>
              </div>
            </div>
          )}

          {active.length > 0 && <ul className="space-y-3">{active.map(keyCard)}</ul>}
          {revoked.length > 0 && (
            <>
              <h2 className="text-sm font-semibold text-text-secondary uppercase tracking-wide pt-2">Revocadas</h2>
              <ul className="space-y-3">{revoked.map(keyCard)}</ul>
            </>
          )}
        </div>
      )}

      {revoking && (
        <Modal title={`¿Revocar la API key «${revoking.label}»?`} onClose={() => setRevoking(null)} maxWidth="max-w-md">
          <p className="text-sm text-text-secondary mb-4">Un agente que la use perderá el acceso. No se puede deshacer.</p>
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" className="btn-secondary min-h-[44px]" disabled={revokeMutation.isPending} onClick={() => setRevoking(null)}>
              Cancelar
            </button>
            <button
              type="button"
              className="btn-primary min-h-[44px]"
              disabled={revokeMutation.isPending}
              onClick={() => revokeMutation.mutate(revoking)}
            >
              Revocar
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}

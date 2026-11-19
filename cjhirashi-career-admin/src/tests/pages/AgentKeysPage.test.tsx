import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render as baseRender, screen, waitFor, fireEvent, within } from '../utils'
import { AgentKeysPage } from '@/pages/AgentKeysPage'
import { agentKeysApi, AgentKey } from '@/api/agentKeys'

vi.mock('@/api/agentKeys')
const api = vi.mocked(agentKeysApi)
const render = () => baseRender(<MemoryRouter><AgentKeysPage /></MemoryRouter>)

const key = (over: Partial<AgentKey> = {}): AgentKey => ({
  id: 'k1', label: 'op-chatgpt', agent_id: 'chatgpt',
  created_at: '2026-11-18T12:00:00Z', last_used_at: null, revoked_at: null, ...over,
})

beforeEach(() => {
  vi.clearAllMocks()
  api.list.mockResolvedValue([key(), key({ id: 'k2', label: 'vieja', agent_id: null, revoked_at: '2026-11-18T13:00:00Z' })])
})

describe('AgentKeysPage', () => {
  it('lista las keys activas y revocadas sin mostrar secretos', async () => {
    render()
    expect(await screen.findByText('op-chatgpt')).toBeInTheDocument()
    expect(screen.getByText('vieja')).toBeInTheDocument()
    expect(screen.getByText('Activa')).toBeInTheDocument()
    expect(screen.getByText('Revocada')).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: /Mis API keys \(1\)/ })).toBeInTheDocument()
    expect(screen.queryByText(/cjc_ak_/)).not.toBeInTheDocument()
  })

  it('sin keys muestra el estado vacío', async () => {
    api.list.mockResolvedValue([])
    render()
    expect(await screen.findByText('Aún no tienes API keys.')).toBeInTheDocument()
  })

  it('crea una key y muestra el secreto una sola vez', async () => {
    api.create.mockResolvedValue({ id: 'k3', label: 'nueva', key: 'cjc_ak_SECRETO', agent_id: 'aira', created_at: '2026-11-18T14:00:00Z' })
    render()
    await screen.findByText('op-chatgpt')
    fireEvent.click(screen.getByRole('button', { name: /Crear API key/ }))
    const form = screen.getByRole('form', { name: 'Nueva API key' })
    fireEvent.change(within(form).getByLabelText('Nombre de la key'), { target: { value: ' nueva ' } })
    fireEvent.change(within(form).getByLabelText('Agente (opcional)'), { target: { value: 'aira' } })
    fireEvent.click(within(form).getByRole('button', { name: 'Crear' }))
    expect(await screen.findByText('cjc_ak_SECRETO')).toBeInTheDocument()
    expect(api.create).toHaveBeenCalledWith('nueva', 'aira')
    fireEvent.click(screen.getByRole('button', { name: 'Entendido' }))
    expect(screen.queryByText('cjc_ak_SECRETO')).not.toBeInTheDocument()
  })

  it('valida el nombre y el id del agente antes de llamar al servidor', async () => {
    render()
    await screen.findByText('op-chatgpt')
    fireEvent.click(screen.getByRole('button', { name: /Crear API key/ }))
    const form = screen.getByRole('form', { name: 'Nueva API key' })
    fireEvent.click(within(form).getByRole('button', { name: 'Crear' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Escribe un nombre')
    fireEvent.change(within(form).getByLabelText('Nombre de la key'), { target: { value: 'ok' } })
    fireEvent.change(within(form).getByLabelText('Agente (opcional)'), { target: { value: 'Mayus Mal' } })
    fireEvent.click(within(form).getByRole('button', { name: 'Crear' }))
    expect(screen.getByRole('alert')).toHaveTextContent('id corto en minúsculas')
    expect(api.create).not.toHaveBeenCalled()
  })

  it('un nombre repetido (409) se explica en español', async () => {
    api.create.mockRejectedValue({ response: { status: 409 } })
    render()
    await screen.findByText('op-chatgpt')
    fireEvent.click(screen.getByRole('button', { name: /Crear API key/ }))
    const form = screen.getByRole('form', { name: 'Nueva API key' })
    fireEvent.change(within(form).getByLabelText('Nombre de la key'), { target: { value: 'op-chatgpt' } })
    fireEvent.click(within(form).getByRole('button', { name: 'Crear' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Ya tienes una API key activa con ese nombre')
  })

  it('revoca con confirmación', async () => {
    api.revoke.mockResolvedValue(undefined)
    render()
    fireEvent.click(await screen.findByRole('button', { name: 'Revocar op-chatgpt' }))
    const dialog = screen.getByRole('dialog')
    expect(dialog).toHaveTextContent('perderá el acceso')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Revocar' }))
    await waitFor(() => expect(api.revoke).toHaveBeenCalledWith('k1'))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('la pestaña «Cómo conectar» muestra la URL base, el encabezado y la instrucción', async () => {
    render()
    await screen.findByText('op-chatgpt')
    fireEvent.click(screen.getByRole('tab', { name: 'Cómo conectar un agente' }))
    expect(screen.getByText('Authorization: Bearer cjc_ak_…')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Copiar Instrucción para el agente' })).toBeInTheDocument()
    expect(screen.getByText(`${window.location.origin}/api/openapi.json`)).toBeInTheDocument()
  })

  it('error de carga ofrece reintentar', async () => {
    api.list.mockRejectedValueOnce(new Error('boom'))
    render()
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudieron cargar')
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(await screen.findByText('op-chatgpt')).toBeInTheDocument()
  })
})

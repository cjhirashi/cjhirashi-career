import { describe, it, expect, vi, beforeEach } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { render, screen, waitFor, fireEvent, within } from '../utils'
import { careerApi } from '@/api/career'
import { MyWeekPage } from '@/pages/search/MyWeekPage'
import { VacanciesPage, vacancyWarnings } from '@/pages/search/VacanciesPage'
import { NetworkingPage, conversation } from '@/pages/search/NetworkingPage'
import { HistoryPage } from '@/pages/search/HistoryPage'
import { toRequest } from '@/components/career/plan/PartDialog'
import { SEARCH_FORMS } from '@/components/career/search/searchResources'
import { planSummary, weekReport } from '../fixtures/searchPlan'

vi.mock('@/api/career')
const api = vi.mocked(careerApi)

const rows: Record<string, unknown[]> = {
  vacancies: [
    { id: 'vac-1', company: 'Empresa Uno', exact_role: 'Arquitecta', process_stage: 'not_applied', fit_percentage: 40, evaluation: 'apply' },
    { id: 'vac-2', company: 'Empresa Dos', exact_role: 'Líder', process_stage: 'applied', fit_percentage: 80 },
    { id: 'vac-3', company: 'Empresa Tres', exact_role: 'Consultora', process_stage: 'not_applied', evaluation: 'do_not_apply' },
  ],
  applications: [],
  'networking-contacts': [{ id: 'ntc-1', name: 'Ana Demo', conversation_state: 'drafted' }],
  'contact-interactions': [
    { id: 'cin-1', contact_id: 'ntc-1', direction: 'out', state: 'draft', content_sent: 'Hola Ana', created_at: '2026-12-29T10:00:00Z' },
  ],
  'follow-ups': [],
  'plan-weeks': [],
}

const at = (path: string, pattern: string, page: React.ReactElement) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path={pattern} element={page} />
      </Routes>
    </MemoryRouter>,
  )

describe('Pantallas del plan de búsqueda', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    api.list.mockImplementation((async (resource: string) => rows[resource] ?? []) as never)
    api.create.mockResolvedValue({} as never)
    api.update.mockResolvedValue({} as never)
    api.closeWeek.mockResolvedValue()
    api.planSummary.mockResolvedValue(planSummary)
    api.planWeek.mockResolvedValue({
      ...weekReport,
      goals: [{ goal_id: 'plg-1', metric: 'vacancies_reviewed', scope: 'week', target: 15, actual: 1, ids: ['vac-2'] }],
      warnings: [{ code: 'vacancy_without_application', message: 'Vacantes avanzadas sin postulación registrada', ids: ['vac-2'] }],
      drafts: [{ id: 'cin-1', contact_id: 'ntc-1', state: 'draft' }],
    })
  })

  it('tocar una columna abre los registros que la forman', async () => {
    at('/search/week', '/search/week', <MyWeekPage />)
    fireEvent.click(await screen.findByRole('button', { name: /Vacantes revisadas: 1 de 15/ }))
    const dialog = await screen.findByRole('dialog')
    expect(await within(dialog).findByText('Empresa Dos · Líder')).toBeInTheDocument()
    expect(within(dialog).queryByText('Empresa Uno · Arquitecta')).not.toBeInTheDocument()
  })

  it('aprueba un borrador desde la semana', async () => {
    at('/search/week', '/search/week', <MyWeekPage />)
    fireEvent.click(await screen.findByRole('button', { name: 'Aprobar mensaje para Ana Demo' }))
    await waitFor(() => expect(api.update).toHaveBeenCalledWith('contact-interactions', 'cin-1', { state: 'approved' }))
  })

  it('postular registra la postulación sin mandar campos vacíos', async () => {
    at('/search/vacancies', '/search/vacancies', <VacanciesPage />)
    fireEvent.click(await screen.findByRole('button', { name: 'Postular a Empresa Uno' }))
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByText(/Compatibilidad menor a 60 · Sin contacto/)).toBeInTheDocument()
    expect(within(dialog).getByText(/no se envía nada/)).toBeInTheDocument()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Registrar postulación' }))
    await waitFor(() => expect(api.create).toHaveBeenCalledWith('applications', { vacancy_id: 'vac-1' }))
  })

  it('no ofrece postular una vacante descartada ni una avanzada sin postulación', async () => {
    at('/search/vacancies', '/search/vacancies', <VacanciesPage />)
    await screen.findByRole('button', { name: 'Postular a Empresa Uno' })
    expect(screen.queryByRole('button', { name: 'Postular a Empresa Tres' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /En proceso/ }))
    expect(screen.getByText('Sin postulación registrada')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Postular a/ })).not.toBeInTheDocument()
  })

  it('los avisos de una postulada salen de su postulación', () => {
    const vacancy = { id: 'vac-9', process_stage: 'applied', fit_percentage: 90 } as never
    expect(vacancyWarnings(vacancy, { id: 'apl-1', warnings: ['below_min_fit'] } as never, 60)).toEqual([
      'Compatibilidad menor a 60',
    ])
  })

  it('la conversación muestra el envío y la respuesta anotada en él', () => {
    const turns = conversation([
      { id: 'cin-2', direction: 'out', state: 'sent', content_sent: 'Hola', response_received: 'Claro', sent_at: '2026-12-29T10:00:00Z' },
    ] as never)
    expect(turns.map((turn) => [turn.label, turn.text])).toEqual([['Enviado', 'Hola'], ['Respuesta', 'Claro']])
  })

  it('marcar enviado pide confirmación y solo cambia el estado', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    at('/search/networking/ntc-1', '/search/networking/:contactId?', <NetworkingPage />)
    const send = await screen.findByRole('button', { name: 'Marcar enviado el mensaje para Ana Demo' })
    fireEvent.click(send)
    expect(api.update).not.toHaveBeenCalled()
    confirm.mockReturnValue(true)
    fireEvent.click(send)
    await waitFor(() => expect(api.update).toHaveBeenCalledWith('contact-interactions', 'cin-1', { state: 'sent' }))
  })

  it('corregir un mensaje viejo sin estado conserva su fecha', async () => {
    rows['contact-interactions'].push({
      id: 'cin-9', contact_id: 'ntc-1', content_sent: 'Saludo viejo', interaction_at: '2026-11-02T10:00:00Z',
    })
    at('/search/networking/ntc-1', '/search/networking/:contactId?', <NetworkingPage />)
    const edits = await screen.findAllByRole('button', { name: 'Editar mensaje para Ana Demo' })
    fireEvent.click(edits[0])
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Guardar' }))
    await waitFor(() =>
      expect(api.update).toHaveBeenCalledWith(
        'contact-interactions', 'cin-9', expect.objectContaining({ sent_at: '2026-11-02T10:00:00Z' }),
      ),
    )
    rows['contact-interactions'].pop()
  })

  it('el conteo por postular no suma las descartadas', async () => {
    at('/search/vacancies', '/search/vacancies', <VacanciesPage />)
    await screen.findByRole('button', { name: 'Postular a Empresa Uno' })
    expect(screen.getByRole('button', { name: /Por postular/ })).toHaveTextContent('Por postular1')
  })

  it('cierra una semana con su revisión', async () => {
    at('/search/history', '/search/history', <HistoryPage />)
    const button = await screen.findByRole('button', { name: /Cerrar semana del/ })
    await waitFor(() => expect(button).toBeEnabled())
    fireEvent.click(button)
    const dialog = screen.getByRole('dialog')
    fireEvent.change(within(dialog).getByLabelText('Qué pasó en la semana'), { target: { value: 'Bien' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cerrar semana' }))
    await waitFor(() =>
      expect(api.closeWeek).toHaveBeenCalledWith('spl-9', '2026-12-28', { review: 'Bien', adjustments: null }),
    )
  })

  it('una hora escrita en el navegador viaja con zona y lo vacío no viaja al crear', () => {
    const sent = toRequest(SEARCH_FORMS.application, { applied_at: '2026-12-30T10:00', channel: null }, true)
    expect(sent).toEqual({ applied_at: new Date('2026-12-30T10:00').toISOString() })
  })
})

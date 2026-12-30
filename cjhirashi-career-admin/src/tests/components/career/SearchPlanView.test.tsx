import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, fireEvent, within } from '../../utils'
import { careerApi } from '@/api/career'
import type { CareerEntity } from '@/types/career'
import { SearchPlanView, goalsInForce, newGoalVersion } from '@/components/career/plan/SearchPlanView'
import { todayCdmx, periodLabel } from '@/components/career/plan/planFormat'
import { planSummary, weekReport } from '../../fixtures/searchPlan'

vi.mock('@/api/career')
const api = vi.mocked(careerApi)

const plan = {
  id: 'spl-9',
  name: 'AI Solutions Architect',
  period_start: '2026-12-29',
  period_end: '2027-01-25',
  plan_status: 'in_progress',
  weekly_capacity_hours: 18,
  min_fit: 60,
  lessons_learned: 'Primero el contacto.',
}

const today = todayCdmx()
const agenda = [
  {
    date: today,
    weekday: 0,
    blocks: [
      { block_id: 'plb-1', start: '09:00', end: '11:00', activity: 'Canal relacional', is_blocked: false, log_id: null },
      { block_id: 'plb-2', start: '15:00', end: '16:00', activity: 'Clase', is_blocked: true, log_id: null },
    ],
  },
]

const rows: Record<string, unknown[]> = {
  'plan-goals': [
    { id: 'plg-1', metric: 'vacancies_reviewed', scope: 'week', target: 15, from_week: null, created_at: '2020-01-01T00:00:00Z' },
    { id: 'plg-6', metric: 'interviews', scope: 'period', target: 2, from_week: null },
  ],
  'plan-channels': [
    { id: 'pch-1', name: 'Relacional', weekly_hours: 20, position: 0 },
    { id: 'pch-2', name: 'Postulaciones', weekly_hours: 10, position: 1 },
  ],
  'plan-companies': [{ id: 'plc-1', target_company_id: 'tco-1', priority: 1 }],
  'target-companies': [{ id: 'tco-1', company_name: 'Empresa Uno' }],
  'follow-ups': [{ id: 'fup-1', action: 'Escribir a Ana', due_on: '2020-01-05', done_at: null }],
}

const handlers = { onBack: vi.fn(), onEdit: vi.fn(), onDelete: vi.fn() }
const show = () => render(<SearchPlanView item={plan as never} details={<p>Ficha</p>} {...handlers} />)

describe('SearchPlanView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    api.planSummary.mockResolvedValue(planSummary)
    api.planWeek.mockResolvedValue({ ...weekReport, agenda })
    api.list.mockImplementation((async (resource: string) => rows[resource] ?? []) as never)
    api.create.mockResolvedValue({} as never)
    api.update.mockResolvedValue({} as never)
  })

  it('muestra todas las semanas y el total', async () => {
    show()
    const table = await screen.findByRole('table')
    expect(within(table).getAllByRole('row')).toHaveLength(6)
    expect(within(table).getByText('28 dic')).toBeInTheDocument()
    expect(within(table).getByText('18 ene')).toBeInTheDocument()
    expect(within(table).getByText('2/60')).toBeInTheDocument()
    expect(within(table).getByText('2/7')).toBeInTheDocument()
    expect(within(table).getAllByText('–/15')).toHaveLength(3)
  })

  it('muestra meta del periodo, exceso de horas, empresas, seguimientos y lecciones', async () => {
    show()
    expect(await screen.findByText('1 de 2')).toBeInTheDocument()
    expect(await screen.findByText('Suman 30 h: 12 h más de las que tienes.')).toBeInTheDocument()
    expect(await screen.findByText('Empresa Uno')).toBeInTheDocument()
    expect(await screen.findByText('Escribir a Ana')).toBeInTheDocument()
    expect(screen.getByText('Primero el contacto.')).toBeInTheDocument()
    expect(screen.getByText('29 dic 2026 a 25 ene 2027 · En curso')).toBeInTheDocument()
  })

  it('marca un bloque como hecho y no ofrece marcar el reservado', async () => {
    show()
    const done = await screen.findByRole('button', { name: /Hecho: Canal relacional/ })
    expect(screen.queryByRole('button', { name: /Hecho: Clase/ })).not.toBeInTheDocument()
    fireEvent.click(done)
    await waitFor(() => expect(api.create).toHaveBeenCalledWith('plan-block-logs', { block_id: 'plb-1', date: today }))
  })

  it('cierra un seguimiento', async () => {
    show()
    fireEvent.click(await screen.findByRole('button', { name: 'Hecho: Escribir a Ana' }))
    await waitFor(() => expect(api.update).toHaveBeenCalled())
    expect(api.update.mock.calls[0][0]).toBe('follow-ups')
    expect(api.update.mock.calls[0][2]).toHaveProperty('done_at')
  })

  it('al editar empresa o seguimiento solo ofrece lo que se puede cambiar', async () => {
    show()
    fireEvent.click(screen.getByRole('button', { name: 'Editar plan' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Editar empresa Empresa Uno' }))
    let dialog = screen.getByRole('dialog', { name: 'Editar empresa' })
    expect(within(dialog).getByLabelText(/Prioridad/)).toBeInTheDocument()
    expect(within(dialog).queryByLabelText(/^Empresa/)).not.toBeInTheDocument()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cerrar' }))
    fireEvent.click(screen.getByRole('button', { name: 'Editar seguimiento Escribir a Ana' }))
    dialog = screen.getByRole('dialog', { name: 'Editar seguimiento' })
    expect(within(dialog).queryByText('Contacto')).not.toBeInTheDocument()
  })

  it('el lápiz abre la edición y da de alta un canal en el plan', async () => {
    show()
    expect(screen.queryByText('+ Canal')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Editar plan' }))
    fireEvent.click(await screen.findByText('+ Canal'))
    const dialog = screen.getByRole('dialog', { name: 'Nuevo canal' })
    fireEvent.change(within(dialog).getByLabelText(/Nombre/), { target: { value: 'Eventos' } })
    fireEvent.change(within(dialog).getByLabelText(/Horas por semana/), { target: { value: '2' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Guardar' }))
    await waitFor(() =>
      expect(api.create).toHaveBeenCalledWith('plan-channels', {
        plan_id: 'spl-9',
        name: 'Eventos',
        weekly_hours: 2,
        position: null,
      }),
    )
  })
})

describe('metas con historia', () => {
  const goal = { id: 'plg-1', metric: 'applications', scope: 'week', target: 4, from_week: '2026-12-28' } as never as CareerEntity

  it('cambiar una meta de semanas pasadas crea otra desde esta semana', () => {
    const payload = { metric: 'applications', scope: 'week', target: 6 }
    expect(newGoalVersion(goal, '2027-01-11')(payload)).toEqual({ ...payload, from_week: '2027-01-11' })
  })

  it('en su primera semana o sin cambios se modifica la misma', () => {
    expect(newGoalVersion(goal, '2026-12-28')({ metric: 'applications', scope: 'week', target: 6 })).toBeNull()
    expect(newGoalVersion(goal, '2027-01-11')({ metric: 'applications', scope: 'week', target: 4 })).toBeNull()
  })

  it('rige la versión más reciente que ya empezó', () => {
    const later: CareerEntity = { ...goal, id: 'plg-2', target: 6, from_week: '2027-01-11' }
    expect(goalsInForce([goal, later], '2027-01-04').map((g) => g.id)).toEqual(['plg-1'])
    expect(goalsInForce([goal, later], '2027-01-18').map((g) => g.id)).toEqual(['plg-2'])
  })

  it('escribe el periodo con ambos años', () => {
    expect(periodLabel('2026-12-29', '2027-01-25')).toBe('29 dic 2026 a 25 ene 2027')
  })
})

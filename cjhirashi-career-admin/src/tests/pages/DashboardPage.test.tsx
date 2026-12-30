import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, fireEvent } from '../utils'
import { DashboardPage } from '@/pages/DashboardPage'
import { useAuthStore } from '@/stores/authStore'
import { careerApi } from '@/api/career'
import { AxiosError } from 'axios'
import { weekReport } from '../fixtures/searchPlan'
import { SearchOverview } from '@/types/career'
import { mockUser } from '../fixtures/mockData'
import { fillWeeks, lastWeekStarts, mondayOf } from '@/components/career/dashboard/weekTrend'

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({
    user: useAuthStore.getState().user,
    accessToken: useAuthStore.getState().accessToken,
    isAuthenticated: useAuthStore.getState().isAuthenticated,
  }),
}))

vi.mock('@/api/career')

const mockedCareerApi = vi.mocked(careerApi)

const baseOverview: SearchOverview = {
  funnel: [
    { label: 'Vacantes', value: 30 },
    { label: 'Aplicaciones', value: 12 },
    { label: 'Entrevistas', value: 4 },
    { label: 'Ofertas', value: 1 },
  ],
  vacancies_by_evaluation: [{ label: 'pending_review', count: 30 }],
  vacancies_by_track: [{ label: 'A', count: 13 }],
  fit_percentage_avg: 79.2,
  fit_percentage_min: 65,
  fit_percentage_max: 90,
  market_segments: [],
  networking_by_status: [{ label: 'pending', count: 8 }],
  networking_by_category: [{ label: 'specialized_recruiter', count: 5 }],
  companies_by_tier: [{ label: '1', count: 22 }],
  companies_by_status: [{ label: 'TBD', count: 43 }],
  active_search_plan: {
    period_start: '2026-08-01',
    period_end: '2026-08-31',
    plan_status: 'in_progress',
    completion_percentage: 40,
    target_cvs_sent: 20,
    target_interviews: 5,
    target_offers: 1,
  },
  applications_by_status: [{ label: 'applied', count: 12 }],
  interviews_by_result: [{ label: 'pending', count: 4 }],
  networking_activities_by_category: [{ label: 'give_value_70', count: 6 }],
  application_interactions_response_rate: { total: 10, positive: 3, rate_percentage: 30 },
  contact_interactions_response_rate: { total: 16, positive: 2, rate_percentage: 12.5 },
  contact_interactions_opportunity_rate: { total: 16, positive: 0, rate_percentage: 0 },
  funnel_conversion_rates: [
    { label: 'Vacantes → Aplicaciones', value_percentage: 40, detail: '12 de 30' },
    { label: 'Aplicaciones → Entrevistas', value_percentage: 33.3, detail: '4 de 12' },
    { label: 'Entrevistas → Ofertas', value_percentage: 25, detail: '1 de 4' },
    { label: 'Tasa de Éxito Total', value_percentage: 3.3, detail: '1 ofertas de 30 vacantes' },
  ],
  vacancy_kpis: [
    { label: 'Tasa de Fit', value_percentage: 85, detail: '17 de 20 evaluadas' },
    { label: 'Tasa de Aplicación sobre Fit', value_percentage: 70.6, detail: '12 de 17 con fit' },
  ],
  networking_kpis: [
    { label: 'Tasa de Conversión de Contactos', value_percentage: 12.5, detail: '1 de 8' },
    { label: 'Tasa de Respuesta', value_percentage: 12.5, detail: '2 de 16' },
    { label: 'Tasa de Oportunidad Generada', value_percentage: 0, detail: '0 de 16' },
  ],
  vacancies_by_platform: [
    { platform: 'LinkedIn', vacancies: 20, applications: 8, interviews: 3, offers: 1, application_rate_percentage: 40 },
    { platform: 'Referido', vacancies: 10, applications: 4, interviews: 1, offers: 0, application_rate_percentage: 40 },
  ],
}

describe('DashboardPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useAuthStore.setState({
      user: mockUser,
      isAuthenticated: true,
      accessToken: 'token123',
    })
    mockedCareerApi.weeklyMetrics.mockResolvedValue([])
    mockedCareerApi.searchOverview.mockResolvedValue(baseOverview)
    mockedCareerApi.count.mockResolvedValue(0)
    mockedCareerApi.list.mockResolvedValue([])
    mockedCareerApi.planWeek.mockRejectedValue(
      new AxiosError('not found', '404', undefined, undefined, { status: 404 } as never),
    )
  })

  describe('encabezado y totales', () => {
    it('muestra el título y el saludo con el nombre', () => {
      render(<DashboardPage />)
      expect(screen.getByRole('heading', { name: 'Dashboard' })).toBeInTheDocument()
      expect(screen.getByText('Hola, Demo User')).toBeInTheDocument()
    })

    it('no muestra la guía de inicio', () => {
      render(<DashboardPage />)
      expect(screen.queryByText('Getting Started')).not.toBeInTheDocument()
    })

    it('muestra los cuatro totales con las cifras de la API', async () => {
      mockedCareerApi.count.mockImplementation(async (resource) => {
        const counts: Record<string, number> = {
          vacancies: 30,
          applications: 12,
          interviews: 4,
          'networking-contacts': 8,
        }
        return counts[resource] ?? 0
      })
      render(<DashboardPage />)
      await waitFor(() => expect(screen.getAllByText('30').length).toBeGreaterThan(0))
      expect(screen.getAllByText('12').length).toBeGreaterThan(0)
      expect(screen.getAllByText('4').length).toBeGreaterThan(0)
      expect(screen.getAllByText('8').length).toBeGreaterThan(0)
    })

    it('usa una columna en móvil', () => {
      const { container } = render(<DashboardPage />)
      const totals = container.querySelector('.stat-card')?.parentElement
      expect(totals).toHaveClass('grid-cols-1', 'md:grid-cols-2', 'lg:grid-cols-4')
    })
  })

  describe('semana contra meta, horas, respuesta y seguimientos', () => {
    it('sin plan activo lo dice en la semana y en las horas', async () => {
      render(<DashboardPage />)
      await waitFor(() => expect(screen.getAllByText('Sin plan activo')).toHaveLength(2))
      expect(screen.getByRole('button', { name: 'Semana siguiente' })).toBeDisabled()
    })

    it('muestra cada meta semanal con lo logrado y las horas como Sin registros', async () => {
      mockedCareerApi.planWeek.mockResolvedValue(weekReport)
      render(<DashboardPage />)
      await waitFor(() => expect(screen.getByText('3 / 15')).toBeInTheDocument())
      expect(screen.getByText('3 / 6')).toBeInTheDocument()
      expect(screen.queryByText('3 / 7')).not.toBeInTheDocument()
      expect(screen.getByText('Sin registros', { selector: 'p' })).toBeInTheDocument()
    })

    it('muestra las horas registradas frente a las del plan', async () => {
      mockedCareerApi.planWeek.mockResolvedValue({ ...weekReport, hours: { logged: 4.5, planned: 18 } })
      render(<DashboardPage />)
      await waitFor(() => expect(screen.getByText('4.5 h')).toBeInTheDocument())
      expect(screen.getByText('de 18 h')).toBeInTheDocument()
    })

    it('la tasa de respuesta queda en Sin dato mientras no haya mensajes clasificados', async () => {
      mockedCareerApi.weeklyMetrics.mockResolvedValue([
        {
          week_start: '2026-12-28', applications_sent: 4, responses_received: 1,
          response_rate_percentage: 25, interviews_scheduled: 0, offers: 0, rejections: 0,
        },
      ])
      render(<DashboardPage />)
      await waitFor(() =>
        expect(
          screen.getByText('Los mensajes de las postulaciones todavía no distinguen acuses de respuestas de personas.'),
        ).toBeInTheDocument(),
      )
      expect(screen.queryByText('30%')).not.toBeInTheDocument()
    })

    it('calcula la tasa de respuesta de personas con la vista semanal', async () => {
      mockedCareerApi.count.mockResolvedValue(5)
      mockedCareerApi.weeklyMetrics.mockResolvedValue([
        {
          week_start: '2026-12-28', applications_sent: 8, responses_received: 1,
          response_rate_percentage: 12.5, interviews_scheduled: 0, offers: 0, rejections: 0,
        },
      ])
      render(<DashboardPage />)
      await waitFor(() =>
        expect(screen.getByText('1 de 8 postulaciones con respuesta de una persona o entrevista')).toBeInTheDocument(),
      )
    })

    it('cuenta solo los seguimientos abiertos cuya fecha ya pasó', async () => {
      mockedCareerApi.list.mockResolvedValue([
        { id: 'fup-1', action: 'Escribir a Ana', due_on: '2020-01-05', done_at: null },
        { id: 'fup-2', action: 'Ya hecho', due_on: '2020-01-05', done_at: '2020-01-06T00:00:00Z' },
        { id: 'fup-3', action: 'Futuro', due_on: '2999-01-01', done_at: null },
      ] as never)
      render(<DashboardPage />)
      await waitFor(() => expect(screen.getByText('Escribir a Ana')).toBeInTheDocument())
      expect(screen.queryByText('Ya hecho')).not.toBeInTheDocument()
      expect(screen.queryByText('Futuro')).not.toBeInTheDocument()
    })
  })

  describe('tendencia por semana', () => {
    it('muestra el aviso de actividad vacía cuando no hay ninguna semana con registro', async () => {
      render(<DashboardPage />)
      await waitFor(() =>
        expect(screen.getByText('Aún no hay actividad de búsqueda registrada.')).toBeInTheDocument()
      )
    })

    it('muestra la tabla detrás de «Ver tabla» cuando hay registros', async () => {
      mockedCareerApi.weeklyMetrics.mockResolvedValue([
        {
          week_start: mondayOf(new Date()),
          applications_sent: 3,
          responses_received: 1,
          response_rate_percentage: 33.3,
          interviews_scheduled: 0,
          offers: 0,
          rejections: 0,
        },
      ])
      render(<DashboardPage />)
      await waitFor(() => expect(screen.getByText('Ver tabla')).toBeInTheDocument())
      expect(screen.getByText('% Respuesta')).toBeInTheDocument()
      expect(screen.getAllByText('33.3%').length).toBeGreaterThan(0)
    })
  })

  describe('embudo de conversión', () => {
    it('muestra las etapas y las tasas entre ellas', async () => {
      render(<DashboardPage />)
      await waitFor(() => expect(screen.getByText('Embudo de conversión')).toBeInTheDocument())
      expect(screen.getByText('40%')).toBeInTheDocument()
      expect(screen.getByText(/12 de 30/)).toBeInTheDocument()
      expect(screen.getByText(/Tasa de Éxito Total/)).toBeInTheDocument()
    })

    it('muestra el estado vacío cuando no hay vacantes', async () => {
      mockedCareerApi.searchOverview.mockResolvedValue({
        ...baseOverview,
        funnel: baseOverview.funnel.map((stage) => ({ ...stage, value: 0 })),
      })
      render(<DashboardPage />)
      await waitFor(() => expect(screen.getByText('Aún no hay vacantes registradas.')).toBeInTheDocument())
    })
  })

  describe('canales de mercado', () => {
    it('muestra los canales con aplicaciones', async () => {
      render(<DashboardPage />)
      await waitFor(() => expect(screen.getByText('Canales de mercado')).toBeInTheDocument())
      expect(screen.getByText('LinkedIn')).toBeInTheDocument()
      expect(screen.getByText('8 de 20')).toBeInTheDocument()
    })

    it('muestra el estado vacío cuando ningún canal tiene aplicaciones', async () => {
      mockedCareerApi.searchOverview.mockResolvedValue({ ...baseOverview, vacancies_by_platform: [] })
      render(<DashboardPage />)
      await waitFor(() => expect(screen.getByText('Aún no hay aplicaciones por canal.')).toBeInTheDocument())
    })

    it('limita a 8 canales y permite ver todos', async () => {
      const platforms = Array.from({ length: 10 }, (_, i) => ({
        platform: `Canal ${i + 1}`,
        vacancies: 10 + i,
        applications: 10 - i,
        interviews: 0,
        offers: 0,
        application_rate_percentage: 0,
      }))
      mockedCareerApi.searchOverview.mockResolvedValue({ ...baseOverview, vacancies_by_platform: platforms })
      render(<DashboardPage />)
      await waitFor(() => expect(screen.getByText('Ver todos (10)')).toBeInTheDocument())
      expect(screen.queryByText('Canal 9')).not.toBeInTheDocument()
      fireEvent.click(screen.getByText('Ver todos (10)'))
      expect(screen.getByText('Canal 9')).toBeInTheDocument()
    })
  })

  describe('más detalle', () => {
    it('conserva vacantes, networking, empresas y plan dentro de Más detalle', async () => {
      render(<DashboardPage />)
      await waitFor(() => expect(screen.getByText('Más detalle')).toBeInTheDocument())
      expect(screen.getByText('Tasa de Fit')).toBeInTheDocument()
      expect(screen.getByText('Tasa de Oportunidad Generada')).toBeInTheDocument()
      expect(screen.getByText('Plan de Búsqueda Activo')).toBeInTheDocument()
      expect(screen.getByText('Empresas Diana')).toBeInTheDocument()
    })

    it('muestra el estado vacío del plan cuando no hay plan activo', async () => {
      mockedCareerApi.searchOverview.mockResolvedValue({ ...baseOverview, active_search_plan: null })
      render(<DashboardPage />)
      await waitFor(() =>
        expect(screen.getByText('No hay ningún plan de búsqueda en progreso.')).toBeInTheDocument()
      )
    })
  })

  describe('usuario', () => {
    it('usa el nombre del usuario autenticado', () => {
      render(<DashboardPage />)
      expect(screen.getByText(/Demo User/)).toBeInTheDocument()
    })

    it('muestra el saludo con otro nombre', () => {
      useAuthStore.setState({ user: { ...mockUser, full_name: 'John Doe' } })
      render(<DashboardPage />)
      expect(screen.getByText('Hola, John Doe')).toBeInTheDocument()
    })
  })
})

describe('weekTrend', () => {
  it('ubica cada fecha en el lunes de su semana (UTC)', () => {
    expect(mondayOf(new Date('2026-12-30T12:00:00Z'))).toBe('2026-12-28')
    expect(mondayOf(new Date('2026-12-28T00:00:00Z'))).toBe('2026-12-28')
    expect(mondayOf(new Date('2026-12-27T23:59:00Z'))).toBe('2026-12-21')
  })

  it('devuelve las últimas N semanas, de la más antigua a la actual', () => {
    const starts = lastWeekStarts(3, new Date('2026-12-30T12:00:00Z'))
    expect(starts).toEqual(['2026-12-14', '2026-12-21', '2026-12-28'])
  })

  it('rellena con ceros las semanas sin registro y suma las filas de una misma semana', () => {
    const weeks = fillWeeks(
      [
        {
          week_start: '2026-12-28',
          applications_sent: 2,
          responses_received: 1,
          response_rate_percentage: 50,
          interviews_scheduled: 0,
          offers: 0,
          rejections: 0,
        },
        {
          week_start: '2026-12-29',
          applications_sent: 1,
          responses_received: 0,
          response_rate_percentage: 0,
          interviews_scheduled: 1,
          offers: 0,
          rejections: 0,
        },
      ],
      3,
      new Date('2026-12-30T12:00:00Z'),
    )
    expect(weeks.map((w) => w.weekStart)).toEqual(['2026-12-14', '2026-12-21', '2026-12-28'])
    expect(weeks[0].hasRecord).toBe(false)
    expect(weeks[2]).toMatchObject({ applications: 3, interviews: 1, hasRecord: true })
  })
})

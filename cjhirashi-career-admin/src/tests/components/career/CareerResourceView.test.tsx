import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { ReactElement } from 'react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { render as renderWithProviders, screen, fireEvent, waitFor, within, createTestQueryClient } from '../../utils'
import { CareerResourceView } from '@/components/career/CareerResourceView'
import { CAREER_RESOURCES } from '@/config/careerResources'
import { careerApi } from '@/api/career'

function render(
  ui: ReactElement,
  options: { queryClient?: ReturnType<typeof createTestQueryClient>; route?: string } = {}
) {
  const { route = '/', queryClient } = options
  return renderWithProviders(<MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>, { queryClient })
}

function PathProbe() {
  const location = useLocation()
  return <div data-testid="pathname">{location.pathname}</div>
}

vi.mock('@/api/career')
// jsdom no puede dibujar Mermaid; cargar la librería real solo deja trabajo pesado
// pendiente que consume el tiempo límite de la prueba siguiente.
vi.mock('mermaid', () => ({
  default: { initialize: vi.fn(), render: vi.fn(() => new Promise(() => {})) },
}))

const mockedCareerApi = vi.mocked(careerApi)

// Real config used to validate this generic component - Competencias is the
// pilot resource for the list/view/edit-in-place redesign (no popup modal).
const config = CAREER_RESOURCES.competencies

const sampleItem = {
  id: 1,
  user_id: 1,
  name: 'Liderazgo Técnico',
  type: 'business',
  category: 'Gestión',
  level: 'Senior',
  years_of_experience: 8,
  proficiency_score: 90,
  depth_description: 'Descripción larga de la profundidad de esta competencia, con varias oraciones.',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-02-01T00:00:00Z',
}

describe('CareerResourceView (list / view / edit-in-place)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockedCareerApi.list.mockResolvedValue([sampleItem] as never)
    mockedCareerApi.count.mockResolvedValue(1)
  })

  it('renders the table by default', async () => {
    render(<CareerResourceView config={config} />)
    await waitFor(() => expect(screen.getByText('Liderazgo Técnico')).toBeInTheDocument())
    expect(screen.getByRole('table')).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Lista' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('tab', { name: 'Vista' })).toHaveAttribute('aria-selected', 'false')
    expect(screen.getByRole('tab', { name: 'Edición' })).toHaveAttribute('aria-selected', 'false')
    expect(screen.getByRole('tab', { name: 'Vista' }).tagName).not.toBe('BUTTON')
    expect(screen.getByRole('tab', { name: 'Edición' }).tagName).not.toBe('BUTTON')
    expect(screen.getByRole('tab', { name: 'Lista' }).tagName).toBe('BUTTON')
  })

  it('activates Vista when a row is opened and returns to list from the Lista tab', async () => {
    render(<CareerResourceView config={config} />)
    await waitFor(() => expect(screen.getByText('Liderazgo Técnico')).toBeInTheDocument())
    fireEvent.click(screen.getByText('Liderazgo Técnico'))
    await waitFor(() => expect(screen.getByRole('tab', { name: 'Vista' })).toHaveAttribute('aria-selected', 'true'))
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Competencias')
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('1')
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Liderazgo Técnico')
    fireEvent.click(screen.getByRole('tab', { name: 'Lista' }))
    await waitFor(() => expect(screen.getByRole('table')).toBeInTheDocument())
    expect(screen.getByRole('tab', { name: 'Lista' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Competencias')
  })

  it('switches to Edición from the edit button, not from the Edición tab', async () => {
    render(<CareerResourceView config={config} />)
    await waitFor(() => expect(screen.getByText('Liderazgo Técnico')).toBeInTheDocument())
    fireEvent.click(screen.getByText('Liderazgo Técnico'))
    await waitFor(() => expect(screen.getByRole('tab', { name: 'Vista' })).toHaveAttribute('aria-selected', 'true'))
    fireEvent.click(screen.getByRole('tab', { name: 'Edición' }))
    expect(screen.getByRole('tab', { name: 'Vista' })).toHaveAttribute('aria-selected', 'true')
    fireEvent.click(screen.getByRole('button', { name: 'Editar' }))
    await waitFor(() => expect(screen.getByRole('tab', { name: 'Edición' })).toHaveAttribute('aria-selected', 'true'))
    const h2 = screen.getByRole('heading', { level: 2 })
    // el breadcrumb usa separadores por CSS, no texto literal
    expect(h2).toHaveTextContent('Competencias')
    expect(h2).toHaveTextContent('Liderazgo Técnico')
  })

  it('shows the total record count next to the title, independent of the page size', async () => {
    mockedCareerApi.count.mockResolvedValue(45)
    render(<CareerResourceView config={config} />)
    await waitFor(() => expect(screen.getByText('45')).toBeInTheDocument())
  })

  it('hides the count while viewing/editing a single record', async () => {
    mockedCareerApi.count.mockResolvedValue(45)
    render(<CareerResourceView config={config} />)
    await waitFor(() => expect(screen.getByText('Liderazgo Técnico')).toBeInTheDocument())
    fireEvent.click(screen.getByText('Liderazgo Técnico'))
    await waitFor(() => expect(screen.queryByText('45')).not.toBeInTheDocument())
  })

  it('never renders a popup dialog - everything happens in place', async () => {
    render(<CareerResourceView config={config} />)
    await waitFor(() => expect(screen.getByText('Liderazgo Técnico')).toBeInTheDocument())
    fireEvent.click(screen.getByText('Liderazgo Técnico'))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('switches to a read-only view showing the full record when a row is clicked', async () => {
    render(<CareerResourceView config={config} />)
    await waitFor(() => expect(screen.getByText('Liderazgo Técnico')).toBeInTheDocument())

    fireEvent.click(screen.getByText('Liderazgo Técnico'))

    // The table is gone, replaced by the record view in the same card.
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    // A field that is NOT one of the table's summary columns is shown in full.
    expect(
      screen.getByText('Descripción larga de la profundidad de esta competencia, con varias oraciones.')
    ).toBeInTheDocument()
    // Metadata section.
    expect(screen.getByText('ID')).toBeInTheDocument()
  })

  it('renders textarea field content as Markdown - bold and paragraph breaks', async () => {
    mockedCareerApi.list.mockResolvedValue([
      {
        ...sampleItem,
        depth_description: 'Primer párrafo con **texto en negritas**.\n\nSegundo párrafo distinto.',
      },
    ] as never)
    const { container } = render(<CareerResourceView config={config} />)
    await waitFor(() => expect(screen.getByText('Liderazgo Técnico')).toBeInTheDocument())

    fireEvent.click(screen.getByText('Liderazgo Técnico'))

    const markdownBody = container.querySelector('.markdown-body')
    expect(markdownBody).toBeInTheDocument()
    expect(markdownBody?.querySelectorAll('p').length).toBe(2)
    expect(markdownBody?.querySelector('strong')?.textContent).toBe('texto en negritas')
  })

  it('renders a Markdown image link as an <img>', async () => {
    mockedCareerApi.list.mockResolvedValue([
      { ...sampleItem, depth_description: '![Diagrama de arquitectura](https://example.com/diagram.png)' },
    ] as never)
    const { container } = render(<CareerResourceView config={config} />)
    await waitFor(() => expect(screen.getByText('Liderazgo Técnico')).toBeInTheDocument())

    fireEvent.click(screen.getByText('Liderazgo Técnico'))

    const img = container.querySelector('.markdown-body img')
    expect(img).toHaveAttribute('src', 'https://example.com/diagram.png')
    expect(img).toHaveAttribute('alt', 'Diagrama de arquitectura')
  })

  it('allows raw HTML with inline style (e.g. centering) for extra formatting', async () => {
    mockedCareerApi.list.mockResolvedValue([
      { ...sampleItem, depth_description: '<div style="text-align:center">Contenido centrado</div>' },
    ] as never)
    const { container } = render(<CareerResourceView config={config} />)
    await waitFor(() => expect(screen.getByText('Liderazgo Técnico')).toBeInTheDocument())

    fireEvent.click(screen.getByText('Liderazgo Técnico'))

    const centered = container.querySelector('.markdown-body div[style]')
    expect(centered?.textContent).toBe('Contenido centrado')
    expect(centered).toHaveStyle({ textAlign: 'center' })
  })

  it('strips <script> tags and event-handler attributes from raw HTML', async () => {
    mockedCareerApi.list.mockResolvedValue([
      {
        ...sampleItem,
        depth_description: '<script>alert(1)</script><div onclick="alert(2)">Texto seguro</div>',
      },
    ] as never)
    const { container } = render(<CareerResourceView config={config} />)
    await waitFor(() => expect(screen.getByText('Liderazgo Técnico')).toBeInTheDocument())

    fireEvent.click(screen.getByText('Liderazgo Técnico'))

    const markdownBody = container.querySelector('.markdown-body')
    expect(markdownBody?.querySelector('script')).not.toBeInTheDocument()
    expect(markdownBody?.querySelector('[onclick]')).not.toBeInTheDocument()
    expect(markdownBody?.textContent).toContain('Texto seguro')
  })

  it('syntax-highlights fenced code blocks and offers a copy button', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.assign(navigator, { clipboard: { writeText } })

    mockedCareerApi.list.mockResolvedValue([
      { ...sampleItem, depth_description: '```js\nconst x = 1;\n```' },
    ] as never)
    const { container } = render(<CareerResourceView config={config} />)
    await waitFor(() => expect(screen.getByText('Liderazgo Técnico')).toBeInTheDocument())

    fireEvent.click(screen.getByText('Liderazgo Técnico'))

    expect(container.querySelector('.markdown-body pre code.hljs')).toBeInTheDocument()
    expect(container.querySelector('.hljs-keyword')?.textContent).toBe('const')
    const wrapper = container.querySelector('.markdown-body pre')?.parentElement
    expect(wrapper?.querySelector(':scope > span')?.textContent).toBe('js')

    const copyButton = screen.getByRole('button', { name: /copiar código/i })
    fireEvent.click(copyButton)
    expect(writeText).toHaveBeenCalledWith('const x = 1;\n')
  })

  it('renders a ```mermaid fenced block as a diagram, not a code block', async () => {
    // jsdom doesn't implement SVG layout (getBBox etc.), so Mermaid's actual
    // render never resolves here - this only asserts the branch is taken
    // (no <pre>, the diagram component mounted) rather than the finished SVG,
    // which is exercised for real against the deployed app instead.
    mockedCareerApi.list.mockResolvedValue([
      { ...sampleItem, depth_description: '```mermaid\ngraph TD\n  A --> B\n```' },
    ] as never)
    const { container } = render(<CareerResourceView config={config} />)
    await waitFor(() => expect(screen.getByText('Liderazgo Técnico')).toBeInTheDocument())

    fireEvent.click(screen.getByText('Liderazgo Técnico'))

    expect(container.querySelector('.markdown-body pre')).not.toBeInTheDocument()
    expect(screen.getByText(/renderizando diagrama/i)).toBeInTheDocument()
  })

  it('goes back to the table when the Lista tab is clicked from the view', async () => {
    render(<CareerResourceView config={config} />)
    await waitFor(() => expect(screen.getByText('Liderazgo Técnico')).toBeInTheDocument())

    fireEvent.click(screen.getByText('Liderazgo Técnico'))
    expect(screen.queryByRole('button', { name: /volver/i })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('tab', { name: 'Lista' }))

    expect(screen.getByRole('table')).toBeInTheDocument()
  })

  it('opens the edit form directly from the row\'s pencil icon, without going through view', async () => {
    render(<CareerResourceView config={config} />)
    await waitFor(() => expect(screen.getByText('Liderazgo Técnico')).toBeInTheDocument())

    fireEvent.click(screen.getByLabelText('Editar'))

    expect(screen.getByRole('form')).toBeInTheDocument()
    expect(screen.getByDisplayValue('Liderazgo Técnico')).toBeInTheDocument()
  })

  it('stays in Edición after clicking Editar from Vista', async () => {
    render(<CareerResourceView config={config} />)
    await waitFor(() => expect(screen.getByText('Liderazgo Técnico')).toBeInTheDocument())

    fireEvent.click(screen.getByText('Liderazgo Técnico'))
    fireEvent.click(screen.getByRole('button', { name: /editar/i }))

    expect(screen.getByRole('form')).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Edición' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeInTheDocument()
  })

  it('opens the edit form from within the view, pre-filled with the record', async () => {
    render(<CareerResourceView config={config} />)
    await waitFor(() => expect(screen.getByText('Liderazgo Técnico')).toBeInTheDocument())

    fireEvent.click(screen.getByText('Liderazgo Técnico'))
    fireEvent.click(screen.getByRole('button', { name: /editar/i }))

    expect(screen.getByDisplayValue('Liderazgo Técnico')).toBeInTheDocument()
  })

  it('places Cancelar and Actualizar as icon buttons on the tab row, not in the form footer', async () => {
    render(<CareerResourceView config={config} />)
    await waitFor(() => expect(screen.getByText('Liderazgo Técnico')).toBeInTheDocument())

    fireEvent.click(screen.getByText('Liderazgo Técnico'))
    fireEvent.click(screen.getByRole('button', { name: /editar/i }))

    const cancel = screen.getByRole('button', { name: 'Cancelar' })
    const save = screen.getByRole('button', { name: 'Actualizar' })
    expect(cancel).toBeInTheDocument()
    expect(save).toBeInTheDocument()
    expect(save).toHaveAttribute('type', 'button')
    expect(save).toHaveAttribute('form')
    const form = screen.getByRole('form')
    expect(form.contains(cancel)).toBe(false)
    expect(form.contains(save)).toBe(false)
    expect(within(form).queryByRole('button', { name: 'Cancelar' })).not.toBeInTheDocument()
  })

  it('cancelling out of edit (opened from view) returns to the view, not the table', async () => {
    render(<CareerResourceView config={config} />)
    await waitFor(() => expect(screen.getByText('Liderazgo Técnico')).toBeInTheDocument())

    fireEvent.click(screen.getByText('Liderazgo Técnico'))
    fireEvent.click(screen.getByRole('button', { name: /editar/i }))
    fireEvent.click(screen.getByRole('button', { name: /cancelar/i }))

    expect(screen.queryByRole('form')).not.toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(screen.getByText('ID')).toBeInTheDocument() // back in the view
  })

  it('cancelling out of create returns to the table', async () => {
    render(<CareerResourceView config={config} />)
    await waitFor(() => expect(screen.getByText('Liderazgo Técnico')).toBeInTheDocument())

    fireEvent.click(screen.getByRole('button', { name: /nuevo/i }))
    expect(screen.getByRole('form')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /cancelar/i }))
    expect(screen.getByRole('table')).toBeInTheDocument()
  })

  it('shows the newly created record in the view after a successful create', async () => {
    mockedCareerApi.create.mockResolvedValue({ ...sampleItem, id: 2, name: 'Pensamiento Sistémico' } as never)
    render(<CareerResourceView config={config} />)
    await waitFor(() => expect(screen.getByText('Liderazgo Técnico')).toBeInTheDocument())

    fireEvent.click(screen.getByRole('button', { name: /nuevo/i }))
    const form = screen.getByRole('form')
    fireEvent.change(within(form).getByLabelText(/^nombre/i), { target: { value: 'Pensamiento Sistémico' } })
    fireEvent.click(within(form).getByRole('button', { name: /^tipo/i }))
    // el nombre accesible de la opción incluye el código: "technical Técnica"
    fireEvent.click(within(form).getByRole('option', { name: /técnica/i }))
    fireEvent.click(screen.getByRole('button', { name: /crear/i }))

    await waitFor(() => expect(screen.getAllByText('Pensamiento Sistémico').length).toBeGreaterThan(0))
    expect(screen.queryByRole('form')).not.toBeInTheDocument()
  })

  describe('singleton resource (portal-about)', () => {
    const identityConfig = CAREER_RESOURCES['portal-about']
    const identityRecord = {
      id: 1,
      user_id: 1,
      professional_tagline: 'AI Solutions Architect',
      bio_summary: 'Bio de prueba',
      unique_value_proposition: 'Propuesta de prueba',
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-02-01T00:00:00Z',
    }

    it('shows a read-only view (not the form) when a record already exists', async () => {
      mockedCareerApi.list.mockResolvedValue([identityRecord] as never)
      render(<CareerResourceView config={identityConfig} />)

      await waitFor(() => expect(screen.getByText('AI Solutions Architect')).toBeInTheDocument())
      expect(screen.queryByRole('form')).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: /editar/i })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: /eliminar/i })).toBeInTheDocument()
    })

    it('goes straight to the create form when there is no record yet', async () => {
      mockedCareerApi.list.mockResolvedValue([] as never)
      render(<CareerResourceView config={identityConfig} />)

      await waitFor(() => expect(screen.getByRole('form')).toBeInTheDocument())
      expect(screen.queryByRole('button', { name: /editar/i })).not.toBeInTheDocument()
    })

    it('switches to the edit form from the view, and cancelling returns to the view', async () => {
      mockedCareerApi.list.mockResolvedValue([identityRecord] as never)
      render(<CareerResourceView config={identityConfig} />)

      await waitFor(() => expect(screen.getByText('AI Solutions Architect')).toBeInTheDocument())
      fireEvent.click(screen.getByRole('button', { name: /editar/i }))

      expect(screen.getByDisplayValue('AI Solutions Architect')).toBeInTheDocument()

      fireEvent.click(screen.getByRole('button', { name: /cancelar/i }))
      expect(screen.queryByRole('form')).not.toBeInTheDocument()
      expect(screen.getByText('AI Solutions Architect')).toBeInTheDocument()
    })

    it('asks for confirmation and deletes from the view', async () => {
      const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true)
      mockedCareerApi.list.mockResolvedValue([identityRecord] as never)
      mockedCareerApi.remove.mockResolvedValue(undefined)
      render(<CareerResourceView config={identityConfig} />)

      await waitFor(() => expect(screen.getByText('AI Solutions Architect')).toBeInTheDocument())
      fireEvent.click(screen.getByRole('button', { name: /eliminar/i }))

      expect(confirmSpy).toHaveBeenCalled()
      await waitFor(() => expect(mockedCareerApi.remove).toHaveBeenCalledWith('portal-about', 1))
      confirmSpy.mockRestore()
    })
  })

  it('still asks for confirmation before deleting from the table row', async () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(false)
    render(<CareerResourceView config={config} />)
    await waitFor(() => expect(screen.getByText('Liderazgo Técnico')).toBeInTheDocument())

    fireEvent.click(screen.getByLabelText('Eliminar'))

    expect(confirmSpy).toHaveBeenCalled()
    expect(mockedCareerApi.remove).not.toHaveBeenCalled()
    confirmSpy.mockRestore()
  })

  it('refreshes the open record when the list query returns newer data', async () => {
    const queryClient = createTestQueryClient()
    render(<CareerResourceView config={config} />, { queryClient })
    await waitFor(() => expect(screen.getByText('Liderazgo Técnico')).toBeInTheDocument())
    fireEvent.click(screen.getByText('Liderazgo Técnico'))
    expect(
      screen.getByText('Descripción larga de la profundidad de esta competencia, con varias oraciones.')
    ).toBeInTheDocument()

    mockedCareerApi.list.mockResolvedValue([
      {
        ...sampleItem,
        depth_description: 'Texto actualizado por el agente.',
        updated_at: '2026-03-01T00:00:00Z',
      },
    ] as never)

    await queryClient.invalidateQueries({ queryKey: ['career', 'competencies'] })

    await waitFor(() => {
      expect(screen.getByText('Texto actualizado por el agente.')).toBeInTheDocument()
    })
    expect(
      screen.queryByText('Descripción larga de la profundidad de esta competencia, con varias oraciones.')
    ).not.toBeInTheDocument()
  })

  it('appends the record slug to the URL when a row is opened', async () => {
    mockedCareerApi.list.mockResolvedValue([{ ...sampleItem, slug: 'liderazgo-tecnico' }] as never)
    render(
      <>
        <PathProbe />
        <CareerResourceView config={config} listPath="/career/competencies" />
      </>,
      { route: '/career/competencies' }
    )
    await waitFor(() => expect(screen.getByText('Liderazgo Técnico')).toBeInTheDocument())
    expect(screen.getByTestId('pathname')).toHaveTextContent(/^\/career\/competencies$/)

    fireEvent.click(screen.getByText('Liderazgo Técnico'))

    await waitFor(() =>
      expect(screen.getByTestId('pathname')).toHaveTextContent('/career/competencies/liderazgo-tecnico')
    )
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('opens the record when the URL already has a slug', async () => {
    mockedCareerApi.list.mockResolvedValue([{ ...sampleItem, slug: 'liderazgo-tecnico' }] as never)
    render(<CareerResourceView config={config} listPath="/career/competencies" />, {
      route: '/career/competencies/liderazgo-tecnico',
    })
    await waitFor(() =>
      expect(
        screen.getByText('Descripción larga de la profundidad de esta competencia, con varias oraciones.')
      ).toBeInTheDocument()
    )
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('falls back to the record id in the URL when there is no slug', async () => {
    render(
      <>
        <PathProbe />
        <CareerResourceView config={config} listPath="/career/competencies" />
      </>,
      { route: '/career/competencies' }
    )
    await waitFor(() => expect(screen.getByText('Liderazgo Técnico')).toBeInTheDocument())
    fireEvent.click(screen.getByText('Liderazgo Técnico'))
    await waitFor(() => expect(screen.getByTestId('pathname')).toHaveTextContent('/career/competencies/1'))
  })
})

describe('CareerResourceView · mensajes de contacto (SPEC-0011)', () => {
  const contactConfig = CAREER_RESOURCES['contact-messages']
  const message = {
    id: 'cmg-1',
    user_id: 'usr-1',
    name: 'Ana Pérez',
    email: 'ana@example.com',
    message: 'Hola,\nquiero hablar de un proyecto.',
    status: 'new',
    read_at: null,
    created_at: '2026-11-04T10:00:00Z',
  }

  beforeEach(() => {
    vi.clearAllMocks()
    mockedCareerApi.list.mockResolvedValue([message] as never)
    mockedCareerApi.count.mockResolvedValue(1)
    mockedCareerApi.update.mockResolvedValue({ ...message, status: 'read', read_at: '2026-11-04T10:01:00Z' } as never)
  })

  it('does not offer to create messages', async () => {
    render(<CareerResourceView config={contactConfig} />)
    await waitFor(() => expect(screen.getByText('Ana Pérez')).toBeInTheDocument())
    expect(screen.queryByRole('button', { name: 'Nuevo' })).not.toBeInTheDocument()
  })

  it('shows the full message and marks a new one as read when opened', async () => {
    render(<CareerResourceView config={contactConfig} />)
    await waitFor(() => expect(screen.getByText('Ana Pérez')).toBeInTheDocument())
    fireEvent.click(screen.getByText('Ana Pérez'))

    await waitFor(() => expect(screen.getByText(/quiero hablar de un proyecto/)).toBeInTheDocument())
    expect(screen.getByText('ana@example.com')).toBeInTheDocument()
    await waitFor(() =>
      expect(mockedCareerApi.update).toHaveBeenCalledWith('contact-messages', 'cmg-1', { status: 'read' })
    )
  })

  it('does not re-mark a message that is already read', async () => {
    mockedCareerApi.list.mockResolvedValue([{ ...message, status: 'read' }] as never)
    render(<CareerResourceView config={contactConfig} />)
    await waitFor(() => expect(screen.getByText('Ana Pérez')).toBeInTheDocument())
    fireEvent.click(screen.getByText('Ana Pérez'))

    await waitFor(() => expect(screen.getByText(/quiero hablar de un proyecto/)).toBeInTheDocument())
    expect(mockedCareerApi.update).not.toHaveBeenCalled()
  })

  it('edits only the status, never name, email or message', async () => {
    mockedCareerApi.list.mockResolvedValue([{ ...message, status: 'read' }] as never)
    render(<CareerResourceView config={contactConfig} />)
    await waitFor(() => expect(screen.getByText('Ana Pérez')).toBeInTheDocument())
    fireEvent.click(screen.getByText('Ana Pérez'))
    await waitFor(() => expect(screen.getByRole('tab', { name: 'Vista' })).toHaveAttribute('aria-selected', 'true'))
    fireEvent.click(screen.getByRole('button', { name: /editar/i }))

    await waitFor(() => expect(screen.getByRole('tab', { name: 'Edición' })).toHaveAttribute('aria-selected', 'true'))
    expect(screen.queryByLabelText('Nombre')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Mensaje')).not.toBeInTheDocument()
  })
})

describe('Menú del Admin · mensajes de contacto (SPEC-0011)', () => {
  it('lista contact-messages en Contenido del portafolio público y ya no en Presencia Digital', async () => {
    const { CAREER_DOMAINS } = await import('@/config/careerResources')
    const portfolio = CAREER_DOMAINS.find((domain) => domain.key === 'portfolio')
    expect(portfolio?.resourceKeys).toContain('contact-messages')
    expect(CAREER_DOMAINS.find((domain) => (domain.key as string) === 'digital')).toBeUndefined()
    expect(CAREER_DOMAINS.some((domain) => domain.label === 'Presencia Digital')).toBe(false)
  })
})

describe('Menú del Admin · Contenido del portafolio público', () => {
  it('agrupa en una sola sección las 9 entradas que alimentan el portal', async () => {
    const { CAREER_DOMAINS } = await import('@/config/careerResources')
    const portfolio = CAREER_DOMAINS.find((domain) => domain.key === 'portfolio')
    expect(portfolio?.label).toBe('Contenido del portafolio público')
    expect(portfolio?.resourceKeys).toEqual([
      'publications',
      'projects',
      'work-history',
      'achievements',
      'competencies',
      'portal-home',
      'portal-about',
      'portal-contact',
      'contact-messages',
    ])
    const identity = CAREER_DOMAINS.find((domain) => domain.key === 'identity')
    expect(identity?.resourceKeys).toContain('certifications')
    const others = CAREER_DOMAINS.filter((domain) => domain.key !== 'portfolio').flatMap((d) => d.resourceKeys)
    for (const key of portfolio?.resourceKeys ?? []) expect(others).not.toContain(key)
  })
})

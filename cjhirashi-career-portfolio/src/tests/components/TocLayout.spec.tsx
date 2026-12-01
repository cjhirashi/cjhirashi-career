import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { TocLayout } from '@/components/Common/TocLayout'

// Sin el renderizador completo de Markdown (carga mermaid): basta su contenedor con encabezados.
const Markdown = ({ children }: { children: string }) => (
  <div className="markdown-content">
    {children.split('\n').filter(l => l.startsWith('#')).map((l, i) => {
      const level = l.match(/^#+/)![0].length
      const Tag = `h${level}` as 'h1'
      return <Tag key={i}>{l.replace(/^#+\s*/, '')}</Tag>
    })}
  </div>
)

const doc = `# Uno\n\ntexto\n\n## Dos\n\ntexto\n\n## Dos\n\n### Tres con acentos: Ñandú\n`

describe('TocLayout', () => {
  it('lists the content headings with unique ids and no page title', async () => {
    const { container } = render(
      <TocLayout>
        <h1>Título de la página</h1>
        <Markdown>{doc}</Markdown>
      </TocLayout>,
    )
    const aside = await screen.findByRole('complementary', { name: 'Índice del contenido', hidden: true })
    const links = Array.from(aside.querySelectorAll('a')).map(a => a.textContent)
    expect(links).toEqual(['Uno', 'Dos', 'Dos', 'Tres con acentos: Ñandú'])
    const ids = Array.from(container.querySelectorAll('.markdown-content h1, h2, h3')).map(h => h.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(screen.queryByText('Título de la página', { selector: 'a' })).toBeNull()
  })

  it('marks a link current and keeps the href anchored to the heading id', async () => {
    const user = userEvent.setup()
    render(
      <TocLayout>
        <Markdown>{doc}</Markdown>
      </TocLayout>,
    )
    const aside = await screen.findByRole('complementary', { name: 'Índice del contenido', hidden: true })
    const link = aside.querySelectorAll('a')[1] as HTMLAnchorElement
    await user.click(link)
    expect(link).toHaveAttribute('aria-current', 'location')
    expect(document.getElementById(link.getAttribute('href')!.slice(1))).toHaveTextContent('Dos')
  })

  it('renders no index with fewer than two headings', () => {
    render(
      <TocLayout>
        <Markdown>{'# Solo uno\n\ntexto'}</Markdown>
      </TocLayout>,
    )
    expect(screen.queryByRole('complementary', { hidden: true })).toBeNull()
  })

  it('mobile index is a floating panel: closed by default, opened by an always-present button', async () => {
    const user = userEvent.setup()
    render(
      <TocLayout>
        <Markdown>{doc}</Markdown>
      </TocLayout>,
    )
    const button = await screen.findByRole('button', { name: 'Abrir el índice' })
    expect(document.getElementById('toc-floating-panel')).toBeNull()
    await user.click(button)
    const panel = document.getElementById('toc-floating-panel')!
    expect(panel.querySelectorAll('a')).toHaveLength(4)
    await user.click(panel.querySelectorAll('a')[2])
    expect(document.getElementById('toc-floating-panel')).toBeNull()
  })

  it('closes the floating panel with Escape', async () => {
    const user = userEvent.setup()
    render(
      <TocLayout>
        <Markdown>{doc}</Markdown>
      </TocLayout>,
    )
    await user.click(await screen.findByRole('button', { name: 'Abrir el índice' }))
    await user.keyboard('{Escape}')
    expect(document.getElementById('toc-floating-panel')).toBeNull()
  })
})

import { describe, it, expect, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { AboutModal } from './AboutModal'
import { PORTFOLIO_URL } from './SiteCredit'

describe('AboutModal', () => {
  it('shows owner, rights, credit and project card; both links go to the portfolio', () => {
    render(<AboutModal onClose={vi.fn()} />)
    const dialog = screen.getByRole('dialog', { name: 'Acerca de Career Admin' })
    expect(within(dialog).getByText('Carlos Jiménez Hirashi')).toBeInTheDocument()
    expect(within(dialog).getByText(/Todos los derechos reservados\./)).toBeInTheDocument()
    const credit = within(dialog).getByRole('link', { name: '@cjhirashi' })
    expect(credit).toHaveAttribute('href', PORTFOLIO_URL)
    expect(credit).toHaveAttribute('rel', expect.stringContaining('noopener'))
    expect(within(dialog).getByRole('link', { name: /cjhirashi\.com\/projects\// })).toHaveAttribute('href', PORTFOLIO_URL)
  })

  it('closes with the X, the Cerrar button and Escape', () => {
    const onClose = vi.fn()
    render(<AboutModal onClose={onClose} />)
    const dialog = screen.getByRole('dialog')
    within(dialog).getAllByRole('button', { name: 'Cerrar' }).forEach((button) => fireEvent.click(button))
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(3)
  })
})

import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { SiteCredit, PORTFOLIO_URL } from './SiteCredit'

describe('SiteCredit', () => {
  it('shows ownership and links @cjhirashi to the portfolio project card', () => {
    render(<SiteCredit />)
    expect(screen.getByText(/Carlos Jiménez Hirashi/)).toBeInTheDocument()
    const link = screen.getByRole('link', { name: '@cjhirashi' })
    expect(link).toHaveAttribute('href', PORTFOLIO_URL)
    expect(link).toHaveAttribute('rel', expect.stringContaining('noopener'))
  })

  it('hides the rights sentence on mobile (hidden sm:inline) and keeps the credit link visible always', () => {
    render(<SiteCredit />)
    const rights = screen.getByText(/Todos los derechos reservados/)
    expect(rights).toHaveClass('hidden', 'sm:inline')
    expect(screen.getByRole('link', { name: '@cjhirashi' }).closest('span')).not.toHaveClass('hidden')
  })
})

/** Ficha de este proyecto en el portafolio; el crédito del pie enlaza a ella. */
export const PORTFOLIO_URL = 'https://cjhirashi.com/projects/sistema-de-gestion-de-carrera-con-ia'

/**
 * Pie de todas las aplicaciones de cjhirashi (Carlos, 2026-12-03): aviso de propiedad y crédito
 * «Desarrollado por @cjhirashi», con el usuario enlazado a la ficha del proyecto en el portafolio.
 */
export const SiteCredit: React.FC<{ className?: string }> = ({ className = '' }) => (
  <footer
    className={`flex flex-wrap items-center justify-center gap-x-3 px-4 py-2 text-center text-xs text-text-secondary ${className}`}
  >
    <span>© {new Date().getFullYear()} Carlos Jiménez Hirashi. Todos los derechos reservados.</span>
    <span>
      Desarrollado por{' '}
      <a
        href={PORTFOLIO_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-block py-0.5 font-semibold underline underline-offset-2 hover:text-cyan-500"
      >
        @cjhirashi
      </a>
    </span>
  </footer>
)

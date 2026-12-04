/** Ficha de este proyecto en el portafolio; el crédito del pie enlaza a ella. */
export const PORTFOLIO_URL = 'https://cjhirashi.com/projects/sistema-de-gestion-de-carrera-con-ia'

/** Datos que muestran el pie y la ventana «Acerca de» (una sola fuente). */
export const APP_NAME = 'Career Admin'
export const APP_TAGLINE = 'Sistema de gestión de carrera con IA'
export const OWNER = 'Carlos Jiménez Hirashi'

/**
 * Pie de todas las aplicaciones de cjhirashi (Carlos, 2026-12-03): aviso de propiedad y crédito
 * «Desarrollado por @cjhirashi», con el usuario enlazado a la ficha del proyecto en el portafolio.
 */
export const SiteCredit: React.FC<{ className?: string }> = ({ className = '' }) => (
  <footer
    className={`flex flex-wrap items-center justify-center gap-x-3 px-4 py-2 text-center text-xs text-text-secondary ${className}`}
  >
    {/* En móvil (< 640 px) solo queda el crédito: el aviso completo vive en «Acerca de» (Mi Perfil). */}
    <span className="hidden sm:inline">
      © {new Date().getFullYear()} {OWNER}. Todos los derechos reservados.
    </span>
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

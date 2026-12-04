import React from 'react'
import { Modal } from './Modal'
import { APP_NAME, APP_TAGLINE, OWNER, PORTFOLIO_URL } from './SiteCredit'

const linkClass = 'font-semibold text-cyan-600 dark:text-cyan-400 underline underline-offset-2 break-all'

/**
 * Ventana «Acerca de» (diseño 2026-12-04): datos de propiedad de la aplicación, como en cualquier software. Aquí vive
 * el aviso completo que el pie fijo oculta en móvil. Los datos salen de `SiteCredit` (una sola fuente).
 */
export const AboutModal: React.FC<{ onClose: () => void }> = ({ onClose }) => (
  <Modal title={`Acerca de ${APP_NAME}`} onClose={onClose} maxWidth="max-w-md">
    <p className="text-sm text-text-secondary mb-4">{APP_TAGLINE}</p>
    <dl className="space-y-3 text-sm">
      <div>
        <dt className="text-xs font-semibold text-text-secondary">Titular</dt>
        <dd className="text-text">{OWNER}</dd>
      </div>
      <div>
        <dt className="text-xs font-semibold text-text-secondary">Derechos</dt>
        <dd className="text-text">© {new Date().getFullYear()}. Todos los derechos reservados.</dd>
      </div>
      <div>
        <dt className="text-xs font-semibold text-text-secondary">Desarrollado por</dt>
        <dd>
          <a href={PORTFOLIO_URL} target="_blank" rel="noopener noreferrer" className={linkClass}>
            @cjhirashi
          </a>
        </dd>
      </div>
      <div>
        <dt className="text-xs font-semibold text-text-secondary">Ficha del proyecto</dt>
        <dd>
          <a href={PORTFOLIO_URL} target="_blank" rel="noopener noreferrer" className={linkClass}>
            {PORTFOLIO_URL.replace('https://', '')}
          </a>
        </dd>
      </div>
    </dl>
    <button type="button" onClick={onClose} className="btn-secondary w-full mt-6">
      Cerrar
    </button>
  </Modal>
)

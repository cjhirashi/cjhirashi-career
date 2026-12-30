import React from 'react'
import { Pencil } from 'lucide-react'

/** Tarjeta de la vista del plan: título, una frase y, si aplica, una acción. */
export const PlanCard: React.FC<{
  title: string
  subtitle: string
  action?: React.ReactNode
  children: React.ReactNode
}> = ({ title, subtitle, action, children }) => (
  <section className="card p-4 sm:p-5 min-w-0" aria-label={title}>
    <div className="flex items-start justify-between gap-2">
      <div className="min-w-0">
        <h2 className="text-base font-semibold text-text">{title}</h2>
        <p className="text-text-secondary text-xs mt-0.5">{subtitle}</p>
      </div>
      {action}
    </div>
    <div className="mt-3">{children}</div>
  </section>
)

/** Acción de texto sin borde («+ Bloque», «Hecho»). */
export const TextAction: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement>> = ({
  className = '',
  children,
  ...props
}) => (
  <button
    type="button"
    className={`inline-flex items-center justify-end gap-1 min-h-[44px] sm:min-h-[36px] px-1 text-sm font-semibold text-primary whitespace-nowrap disabled:opacity-40 ${className}`}
    {...props}
  >
    {children}
  </button>
)

/** Botón de icono sin borde ni fondo. */
export const IconAction: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string; icon?: React.ElementType }
> = ({ label, icon: Icon = Pencil, className = '', ...props }) => (
  <button
    type="button"
    aria-label={label}
    title={label}
    className={`inline-flex items-center justify-center w-11 h-11 sm:w-9 sm:h-9 flex-shrink-0 text-text-secondary hover:text-primary disabled:opacity-30 ${className}`}
    {...props}
  >
    <Icon size={18} aria-hidden="true" />
  </button>
)

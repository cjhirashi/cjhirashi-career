import React from 'react'
import { Link } from 'react-router-dom'
import { DataGap } from '@/components/career/dashboard/DataGap'

/** Página de la búsqueda: mismo ancho máximo y desplazamiento que la vista del plan. */
export const SearchPage: React.FC<{ title: string; action?: React.ReactNode; children: React.ReactNode }> = ({
  title,
  action,
  children,
}) => (
  <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden">
    <div className="mx-auto w-full max-w-[1200px] min-w-0 pb-4">
      <header className="flex items-center justify-between gap-2 mb-3 min-h-[44px]">
        <h1 className="text-2xl font-bold text-text min-w-0 break-words">{title}</h1>
        {action}
      </header>
      {children}
    </div>
  </div>
)

export const NoActivePlan: React.FC = () => (
  <div className="card p-4">
    <DataGap state="Sin plan activo" reason="Ningún plan de búsqueda está en curso." />
    <Link to="/career/search-plans" className="flex justify-center items-center min-h-[44px] text-sm font-semibold text-primary">
      Ir a Planes de búsqueda
    </Link>
  </div>
)

export const ErrorText: React.FC<{ children?: React.ReactNode }> = ({ children }) =>
  children ? (
    <p role="alert" className="text-red-600 dark:text-red-400 text-sm mb-3">
      {children}
    </p>
  ) : null

/** Marca ámbar de «revisa esto»; no es un error. */
export const WarnChip: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span className="badge badge-warning">{children}</span>
)

/** Fila de opciones excluyentes con su conteo. */
export function Segments<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: { value: T; label: string; count?: number }[]
  value: T
  onChange: (value: T) => void
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className={`min-h-[40px] px-3 rounded-full text-sm font-semibold whitespace-nowrap ${
            option.value === value ? 'bg-primary text-white' : 'text-text-secondary bg-slate-500/10'
          }`}
        >
          {option.label}
          {option.count != null && <span className="ml-1.5 tabular-nums opacity-80">{option.count}</span>}
        </button>
      ))}
    </div>
  )
}

export const SearchInput: React.FC<{ value: string; onChange: (value: string) => void; label: string }> = ({
  value,
  onChange,
  label,
}) => (
  <input
    type="search"
    className="input-field w-full"
    aria-label={label}
    placeholder={label}
    value={value}
    onChange={(event) => onChange(event.target.value)}
  />
)

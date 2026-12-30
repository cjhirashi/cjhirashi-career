import React from 'react'

/**
 * Estado de un bloque cuyo dato todavía no existe en la fuente. Nunca muestra
 * 0: «0» significa que hay registros y la cifra es cero.
 */
export const DataGap: React.FC<{ state: string; reason: string }> = ({ state, reason }) => (
  <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 px-4 py-6 text-center">
    <p className="text-text font-semibold text-lg">{state}</p>
    <p className="text-text-secondary text-xs mt-2 break-words">{reason}</p>
  </div>
)

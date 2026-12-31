import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { CAREER_RESOURCES } from '@/config/careerResources'

const BASE_TITLE = 'Admin Panel'

// Exact-path titles - mirrors the labels used in Sidebar.tsx's menuItems /
// AGENT_LINKS / SETTINGS_LINKS so both stay in sync.
const STATIC_TITLES: Record<string, string> = {
  '/dashboard': 'Dashboard',
  '/metrics': 'Métricas',
  '/search-metrics': 'Métricas de Búsqueda',
  '/search/week': 'Mi semana',
  '/search/vacancies': 'Vacantes',
  '/search/networking': 'Networking',
  '/search/history': 'Historial',
  '/files': 'Archivos',
  '/tasks': 'Tareas',
  '/profile': 'Perfil',
  '/change-password': 'Cambiar contraseña',
  '/login': 'Iniciar sesión',
}

// Prefix titles - for routes with an optional trailing param
// (/career/:resourceKey/:recordSlug?, etc).
const PREFIX_TITLES: [string, string][] = [
  ['/search/networking/', 'Networking'],
  ['/agent/pdf-template-styles', 'Estilos PDF'],
  ['/agent/pdf-templates', 'Plantillas PDF'],
]

const resolveSectionTitle = (pathname: string): string => {
  if (STATIC_TITLES[pathname]) return STATIC_TITLES[pathname]

  const careerMatch = pathname.match(/^\/career\/([^/]+)/)
  if (careerMatch) {
    const resource = CAREER_RESOURCES[careerMatch[1]]
    if (resource) return resource.label
  }

  const prefixMatch = PREFIX_TITLES.find(([prefix]) => pathname.startsWith(prefix))
  if (prefixMatch) return prefixMatch[1]

  return BASE_TITLE
}

/** Keeps the browser tab title as "Admin Panel - <Sección>" in sync with the route. */
export const usePageTitle = (): void => {
  const { pathname } = useLocation()

  useEffect(() => {
    const section = resolveSectionTitle(pathname)
    document.title = section === BASE_TITLE ? BASE_TITLE : `${BASE_TITLE} - ${section}`
  }, [pathname])
}

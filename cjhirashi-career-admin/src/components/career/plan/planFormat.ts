import type { CareerEntity } from '@/types/career'

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
const LONG_MONTHS = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
]
export const WEEKDAYS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo']
const DAY_MS = 86_400_000

const parts = (iso: string) => {
  const [year, month, day] = iso.slice(0, 10).split('-').map(Number)
  return { year, month: month - 1, day }
}

/** «28 dic» */
export const shortDate = (iso: string): string => `${parts(iso).day} ${MONTHS[parts(iso).month]}`
/** «25 de enero» */
export const longDate = (iso: string): string => `${parts(iso).day} de ${LONG_MONTHS[parts(iso).month]}`
/** «29 dic 2026 a 25 ene 2027» */
export const periodLabel = (start: string | null, end: string | null): string => {
  const full = (iso: string) => `${shortDate(iso)} ${parts(iso).year}`
  if (start && end) return `${full(start)} a ${full(end)}`
  if (start) return `Desde el ${full(start)}`
  return end ? `Hasta el ${full(end)}` : 'Sin periodo'
}

/** Hoy en Ciudad de México, que es como la API corta días y semanas. */
export const todayCdmx = (now: Date = new Date()): string =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mexico_City' }).format(now)

export const addDays = (iso: string, days: number): string =>
  new Date(Date.parse(`${iso}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10)

export const mondayOfDay = (iso: string): string =>
  addDays(iso, -((new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7))

export const PLAN_STATUS_LABELS: Record<string, string> = {
  not_started: 'No iniciado',
  in_progress: 'En curso',
  paused: 'Pausado',
  completed: 'Completado',
  cancelled: 'Cancelado',
}

export const METRIC_LABELS: Record<string, string> = {
  vacancies_reviewed: 'Vacantes revisadas',
  applications: 'Postulaciones',
  contacts_identified: 'Contactos identificados',
  messages_sent: 'Mensajes enviados',
  new_conversations: 'Conversaciones nuevas',
  recruiters_approached: 'Reclutadores abordados',
  companies_researched: 'Empresas investigadas',
  interviews: 'Entrevistas',
  hours: 'Horas',
}

export const num = (value: unknown): number => (typeof value === 'number' ? value : Number(value ?? 0))

/** Orden por un campo numérico y, a igualdad, por el número del id (orden de alta). */
export const byNumberThenId =
  (field: string) =>
  (a: CareerEntity, b: CareerEntity): number => {
    const rank = (item: CareerEntity) => (item[field] == null ? Number.MAX_SAFE_INTEGER : num(item[field]))
    const serial = (item: CareerEntity) => Number(String(item.id).split('-').pop())
    return rank(a) - rank(b) || serial(a) - serial(b)
  }

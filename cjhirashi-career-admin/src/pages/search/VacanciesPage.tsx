import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { PartDialog, PartRequest } from '@/components/career/plan/PartDialog'
import { IconAction, TextAction } from '@/components/career/plan/PlanPieces'
import { shortDate } from '@/components/career/plan/planFormat'
import { ErrorText, SearchInput, SearchPage, Segments, WarnChip } from '@/components/career/search/SearchPieces'
import { SEARCH_FORMS } from '@/components/career/search/searchResources'
import { LoadingSpinner } from '@/components/LoadingSpinner'
import { VACANCY_STAGE_OPTIONS } from '@/config/careerResources'
import { useCareerAll, usePlanWeek } from '@/hooks/useCareerResource'
import type { CareerEntity } from '@/types/career'
import { getErrorMessage } from '@/utils/errors'

type Tab = 'pending' | 'in_process' | 'closed'
const TABS: { value: Tab; label: string }[] = [
  { value: 'pending', label: 'Por postular' },
  { value: 'in_process', label: 'En proceso' },
  { value: 'closed', label: 'Cerradas' },
]
const CLOSED = ['hired', 'rejected', 'withdrawn', 'no_response']
const DEFAULT_MIN_FIT = 60
const DISCARDED = 'Descartadas'

export const tabOf = (vacancy: CareerEntity): Tab => {
  const stage = String(vacancy.process_stage ?? 'not_applied')
  if (stage === 'not_applied') return 'pending'
  return CLOSED.includes(stage) ? 'closed' : 'in_process'
}

export const isDiscarded = (vacancy: CareerEntity): boolean =>
  tabOf(vacancy) === 'pending' && (vacancy.evaluation === 'do_not_apply' || vacancy.is_active === false)

/** Avisos de una vacante: los de su postulación si la tiene, los previos si no. */
export const vacancyWarnings = (vacancy: CareerEntity, application: CareerEntity | undefined, minFit: number): string[] => {
  if (!application && tabOf(vacancy) !== 'pending') return ['Sin postulación registrada']
  const codes = application ? ((application.warnings as string[] | undefined) ?? []) : []
  const fit = vacancy.fit_percentage as number | null | undefined
  const noFit = application ? codes.includes('without_fit') : fit == null
  const lowFit = application ? codes.includes('below_min_fit') : fit != null && fit < minFit
  const noContact = application ? codes.includes('without_contact') : !vacancy.contact_id
  return [
    lowFit ? `Compatibilidad menor a ${minFit}` : '',
    noFit ? 'Sin compatibilidad' : '',
    noContact ? 'Sin contacto' : '',
  ].filter(Boolean)
}

const applyRequest = (vacancy: CareerEntity, warnings: string[]): PartRequest => ({
  config: SEARCH_FORMS.application,
  title: `Postular: ${String(vacancy.company)}`,
  submitLabel: 'Registrar postulación',
  presetValues: { vacancy_id: vacancy.id },
  defaults: { recruiter_contact_id: vacancy.contact_id ?? undefined },
  note: (
    <div className="mb-3 space-y-2">
      <p className="text-sm text-text">{String(vacancy.exact_role)}</p>
      {warnings.length > 0 && (
        <p className="text-sm text-amber-700 dark:text-amber-400">{warnings.join(' · ')}. Se guarda igual, marcada.</p>
      )}
      <p className="text-xs text-text-secondary">Solo se anota en Career: no se envía nada a la empresa.</p>
    </div>
  ),
})

export const VacanciesPage: React.FC = () => {
  const vacancies = useCareerAll('vacancies')
  const applications = useCareerAll('applications')
  const plan = usePlanWeek('active')
  const minFit = plan.data?.plan.min_fit ?? DEFAULT_MIN_FIT
  const [tab, setTab] = useState<Tab>('pending')
  const [search, setSearch] = useState('')
  const [dialog, setDialog] = useState<PartRequest | null>(null)

  const all = vacancies.data ?? []
  const text = search.trim().toLowerCase()
  const shown = all.filter(
    (v) => tabOf(v) === tab && (!text || `${String(v.company)} ${String(v.exact_role)}`.toLowerCase().includes(text)),
  )
  const groups = [
    ...VACANCY_STAGE_OPTIONS.map((option) => ({
      label: option.label,
      rows: shown.filter((v) => (v.process_stage ?? 'not_applied') === option.value && !isDiscarded(v)),
    })),
    { label: DISCARDED, rows: shown.filter(isDiscarded) },
  ].filter((group) => group.rows.length > 0)
  const failed = vacancies.isError ? vacancies.error : applications.isError ? applications.error : null
  const loading = vacancies.isLoading || applications.isLoading

  return (
    <SearchPage
      title="Vacantes"
      action={<IconAction label="Nueva vacante" icon={Plus} onClick={() => setDialog({ config: SEARCH_FORMS.vacancy })} />}
    >
      <ErrorText>{failed ? getErrorMessage(failed) : null}</ErrorText>
      <div className="space-y-2 mb-3">
        <Segments
          label="Etapa"
          value={tab}
          onChange={setTab}
          options={TABS.map((option) => ({ ...option, count: all.filter((v) => tabOf(v) === option.value && !isDiscarded(v)).length }))}
        />
        <SearchInput value={search} onChange={setSearch} label="Buscar empresa o puesto" />
      </div>
      {loading && <LoadingSpinner fullScreen={false} message="Cargando vacantes..." />}
      {!loading && groups.length === 0 && <p className="text-text-secondary text-sm">No hay vacantes aquí.</p>}

      {groups.map((group) => (
        <section key={group.label} aria-label={group.label} className="mb-4">
          <h2 className="text-xs font-semibold text-text-secondary uppercase tracking-wide mb-2">
            {group.label} · {group.rows.length}
          </h2>
          <ul className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2">
            {[...group.rows]
              .sort((a, b) => Number(b.fit_percentage ?? -1) - Number(a.fit_percentage ?? -1))
              .map((vacancy) => {
                const application = applications.data?.find((a) => a.vacancy_id === vacancy.id)
                const warnings = vacancyWarnings(vacancy, application, minFit)
                const canApply = !loading && !application && tabOf(vacancy) === 'pending' && !isDiscarded(vacancy)
                const facts = [
                  vacancy.fit_percentage != null ? `Compatibilidad ${String(vacancy.fit_percentage)}` : '',
                  vacancy.found_date ? `vista el ${shortDate(String(vacancy.found_date))}` : '',
                ].filter(Boolean)
                return (
                  <li key={vacancy.id} className="card p-3 min-w-0 flex flex-col">
                    <p className="text-sm font-semibold text-text break-words">{String(vacancy.company)}</p>
                    <p className="text-sm text-text break-words">{String(vacancy.exact_role)}</p>
                    <p className="text-xs text-text-secondary mt-0.5">{facts.join(' · ')}</p>
                    {isDiscarded(vacancy) && vacancy.discard_reason ? (
                      <p className="text-xs text-text-secondary mt-1 break-words">{String(vacancy.discard_reason)}</p>
                    ) : null}
                    {warnings.length > 0 && !isDiscarded(vacancy) && (
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {warnings.map((warning) => (
                          <WarnChip key={warning}>{warning}</WarnChip>
                        ))}
                      </div>
                    )}
                    <div className="flex items-center justify-end gap-x-4 mt-auto pt-1">
                      <Link
                        to={`/career/vacancies/${vacancy.id}`}
                        className="inline-flex items-center min-h-[44px] text-sm font-semibold text-text-secondary"
                        aria-label={`Ficha de ${String(vacancy.company)}`}
                      >
                        Ficha
                      </Link>
                      {canApply && (
                        <>
                          <TextAction
                            className="!text-text-secondary"
                            aria-label={`Descartar ${String(vacancy.company)}`}
                            onClick={() =>
                              setDialog({
                                config: SEARCH_FORMS.discard,
                                record: vacancy,
                                title: `Descartar: ${String(vacancy.company)}`,
                                presetValues: { evaluation: 'do_not_apply' },
                                submitLabel: 'Descartar',
                                canDelete: false,
                              })
                            }
                          >
                            Descartar
                          </TextAction>
                          <TextAction
                            aria-label={`Postular a ${String(vacancy.company)}`}
                            onClick={() => setDialog(applyRequest(vacancy, warnings))}
                          >
                            Postular
                          </TextAction>
                        </>
                      )}
                    </div>
                  </li>
                )
              })}
          </ul>
        </section>
      ))}

      {dialog && <PartDialog {...dialog} onClose={() => setDialog(null)} />}
    </SearchPage>
  )
}

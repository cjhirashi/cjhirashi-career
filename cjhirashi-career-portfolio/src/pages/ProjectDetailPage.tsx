import { Link, useParams } from 'react-router-dom'
import { useProjectBySlug } from '@/hooks/useProjects'
import { LoadingSpinner } from '@/components/Common/LoadingSpinner'
import { ErrorMessage } from '@/components/Common/ErrorMessage'
import { MetricChips } from '@/components/Common/MetricChips'
import { Markdown } from '@/components/Common/Markdown'
import { TocLayout } from '@/components/Common/TocLayout'
import { useTrackClick, useTrackProjectOpen } from '@/hooks/useTracking'

const formatVerifiedDate = (isoDate: string) =>
  new Date(`${isoDate}T00:00:00Z`).toLocaleDateString('es-MX', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })

export const ProjectDetailPage = () => {
  const { slug } = useParams<{ slug: string }>()
  const { data: project, isLoading, error } = useProjectBySlug(slug ?? '')
  const { trackClick } = useTrackClick()
  useTrackProjectOpen(project?.slug, project?.id)

  if (isLoading) return <LoadingSpinner />
  if (error || !project) return <ErrorMessage message="No se pudo cargar el proyecto" />

  return (
    <div className="min-h-screen py-16 px-4 sm:px-6 lg:px-8">
      <TocLayout>
        <Link to="/projects" className="text-primary text-sm font-medium mb-6 inline-block">
          ← Volver a Proyectos
        </Link>

        {project.image_url && (
          <img
            src={project.image_url}
            alt={project.title}
            className="w-full aspect-[7/5] object-contain rounded-2xl mb-8 bg-gradient-to-br from-cyan-100 to-slate-100 dark:from-slate-800 dark:to-slate-900"
          />
        )}

        <div className="flex flex-wrap items-center gap-2 mb-4">
          {project.category && <span className="badge mono">{project.category}</span>}
          {project.industry && <span className="badge badge-secondary">{project.industry}</span>}
          {project.year && <span className="badge badge-secondary mono">{project.year}</span>}
        </div>

        <h1 className="text-3xl sm:text-4xl font-bold text-text mb-4">{project.title}</h1>

        {project.card_summary && <p className="text-lg text-text-secondary mb-6">{project.card_summary}</p>}

        <div className="mb-8">
          <MetricChips metrics={project.metrics} />
        </div>

        <div className="flex gap-3 mb-10">
          {[
            project.demo_url && { href: project.demo_url, label: 'Ver demo', trackId: 'demo' },
            project.notebook_url && { href: project.notebook_url, label: 'Ver notebook', trackId: 'notebook' },
            project.github_url && { href: project.github_url, label: 'GitHub', trackId: 'github' },
          ]
            .filter((link): link is { href: string; label: string; trackId: string } => Boolean(link))
            .map(link => (
              <a
                key={link.trackId}
                href={link.href}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackClick(`project-${link.trackId}-${project.id}`)}
                className="btn px-6 py-2 text-sm font-medium"
              >
                {link.label}
              </a>
            ))}
        </div>

        {project.presentacion && <Markdown>{project.presentacion}</Markdown>}
        {project.tecnico && <Markdown>{project.tecnico}</Markdown>}
        {project.estado && <Markdown>{project.estado}</Markdown>}
        {project.estado_verificado_el && (
          <p className="text-sm text-text-secondary mb-8">
            Estado verificado el {formatVerifiedDate(project.estado_verificado_el)}
          </p>
        )}

        {project.tech_stack.length > 0 && (
          <div className="mb-8">
            <h2 className="text-xl font-bold text-text mb-3">Stack tecnológico</h2>
            <div className="flex flex-wrap gap-2">
              {project.tech_stack.map(tech => (
                <span key={tech} className="badge mono">
                  {tech}
                </span>
              ))}
            </div>
          </div>
        )}
      </TocLayout>
    </div>
  )
}

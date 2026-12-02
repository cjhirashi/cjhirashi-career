import { Link, useParams } from 'react-router-dom';
import { format, parseISO } from 'date-fns';
import { es } from 'date-fns/locale'
import { useBlogPostBySlug } from '@/hooks/useBlog';
import { LoadingSpinner } from '@/components/Common/LoadingSpinner';
import { ErrorMessage } from '@/components/Common/ErrorMessage';
import { Markdown } from '@/components/Common/Markdown';
import { TocLayout } from '@/components/Common/TocLayout';

export const BlogPostPage = () => {
  const { slug } = useParams<{ slug: string }>();
  const { data: post, isLoading, error } = useBlogPostBySlug(slug ?? '');

  if (isLoading) return <LoadingSpinner />;
  if (error || !post) return <ErrorMessage message="No se encontró este artículo" />;

  const publishDate = post.published_at
    ? format(parseISO(post.published_at), "d 'de' MMMM, yyyy", { locale: es })
    : '';

  return (
    <div className="min-h-screen py-16 px-4 sm:px-6 lg:px-8">
      <TocLayout>
        <article>
          <Link to="/blog" className="text-primary text-sm font-medium mb-6 inline-block">
            ← Volver al Blog
          </Link>

          {post.image_url && (
            <img
              src={post.image_url}
              alt={post.title}
              className="w-full aspect-[7/5] object-contain rounded-2xl mb-6 bg-gradient-to-br from-cyan-100 to-slate-100 dark:from-slate-800 dark:to-slate-900"
            />
          )}

          <div className="mono flex items-center gap-3 text-xs text-text-secondary mb-3">
            {post.content_type && <span className="badge mono">{post.content_type}</span>}
            {publishDate && <time dateTime={post.published_at ?? undefined}>{publishDate}</time>}
            {post.reading_minutes && <span>· {post.reading_minutes} min de lectura</span>}
          </div>

          <h1 className="text-3xl sm:text-4xl font-bold text-text mb-6">{post.title}</h1>

          {post.tags.length > 0 && (
            <div className="flex flex-wrap gap-2 mb-8">
              {post.tags.map(tag => (
                <span key={tag} className="badge mono">
                  {tag}
                </span>
              ))}
            </div>
          )}

          {post.body_content ? (
            <Markdown>{post.body_content}</Markdown>
          ) : (
            post.excerpt && <p className="text-text-secondary text-lg">{post.excerpt}</p>
          )}

          {post.publication_url && (
            <a
              href={post.publication_url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary hover:[text-shadow:0_0_10px_var(--primary-glow)] font-medium text-sm inline-block mt-8"
            >
              Ver publicación original →
            </a>
          )}
        </article>
      </TocLayout>
    </div>
  );
};

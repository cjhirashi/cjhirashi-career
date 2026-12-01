import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { ListTree } from 'lucide-react'

/** Selector de los encabezados del contenido publicado (no cuenta el título de la página). */
const HEADING_SELECTOR = '.markdown-content :is(h1, h2, h3, h4, h5, h6)'
/** Distancia bajo la parte alta de la ventana a partir de la cual un encabezado ya es el vigente (cabecera fija + aire). */
const ACTIVE_OFFSET = 112

interface TocItem {
  id: string
  level: number
  text: string
  el: HTMLElement
}

const slugify = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'seccion'

/** Lee los encabezados del contenido ya dibujado y les da un id único para poder enlazarlos. */
const readHeadings = (root: HTMLElement): TocItem[] => {
  const used = new Set<string>()
  const items: TocItem[] = []
  root.querySelectorAll<HTMLElement>(HEADING_SELECTOR).forEach(el => {
    const text = (el.textContent ?? '').trim()
    if (!text) return
    let id = el.id || `toc-${slugify(text)}`
    for (let n = 2; used.has(id); n += 1) id = `toc-${slugify(text)}-${n}`
    used.add(id)
    if (el.id !== id) el.id = id
    items.push({ id, level: Number(el.tagName[1]), text, el })
  })
  return items
}

const sameItems = (a: TocItem[], b: TocItem[]) =>
  a.length === b.length && a.every((item, i) => item.el === b[i].el && item.text === b[i].text)

/** Índice de encabezados: se relee si el contenido cambia (diagramas y datos que llegan tarde). */
const useHeadings = (root: HTMLElement | null) => {
  const [items, setItems] = useState<TocItem[]>([])

  useEffect(() => {
    if (!root) return
    let timer: number | undefined
    const refresh = () => {
      const next = readHeadings(root)
      setItems(prev => (sameItems(prev, next) ? prev : next))
    }
    refresh()
    const observer = new MutationObserver(() => {
      window.clearTimeout(timer)
      timer = window.setTimeout(refresh, 100)
    })
    observer.observe(root, { childList: true, subtree: true, characterData: true })
    return () => {
      observer.disconnect()
      window.clearTimeout(timer)
    }
  }, [root])

  return items
}

/** Encabezado vigente: el último que ya llegó a la parte alta de la ventana (o el primero). */
const useActiveIndex = (items: TocItem[]) => {
  const [active, setActive] = useState(0)

  useEffect(() => {
    if (items.length === 0) return
    let frame = 0
    const update = () => {
      frame = 0
      let current = 0
      items.forEach((item, index) => {
        if (item.el.getBoundingClientRect().top <= ACTIVE_OFFSET) current = index
      })
      setActive(current)
    }
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      if (frame) window.cancelAnimationFrame(frame)
    }
  }, [items])

  return [active, setActive] as const
}

const TocList = ({
  items,
  active,
  onGo,
}: {
  items: TocItem[]
  active: number
  onGo: (item: TocItem, index: number) => void
}) => {
  const base = Math.min(...items.map(i => i.level))
  return (
    <ol className="toc-list">
      {items.map((item, index) => (
        <li key={item.id} style={{ paddingLeft: `${Math.min(item.level - base, 3) * 0.75}rem` }}>
          <a
            href={`#${item.id}`}
            className="toc-link"
            aria-current={index === active ? 'location' : undefined}
            title={item.text}
            onClick={event => {
              event.preventDefault()
              onGo(item, index)
            }}
          >
            {item.text}
          </a>
        </li>
      ))}
    </ol>
  )
}

interface TocContextValue {
  items: TocItem[]
  active: number
  go: (item: TocItem, index: number) => void
}
const TocContext = createContext<TocContextValue | null>(null)

/**
 * Índice desplegable «En esta página» para pantallas menores a `lg`. Se coloca dentro de `TocLayout`,
 * justo antes del contenido; con menos de dos encabezados no dibuja nada.
 */
export const TocMobile = () => {
  const ctx = useContext(TocContext)
  if (!ctx || ctx.items.length < 2) return null
  return (
    <details data-toc-mobile className="toc-mobile lg:hidden mb-8">
      <summary>
        <ListTree size={16} aria-hidden="true" />
        <span>En esta página</span>
      </summary>
      <nav aria-label="Índice de encabezados">
        <TocList items={ctx.items} active={ctx.active} onGo={ctx.go} />
      </nav>
    </details>
  )
}

/**
 * Página de lectura con índice de encabezados del contenido (proyectos y artículos): barra derecha fija
 * desde `lg`; en pantallas menores, `TocMobile` (donde la página lo ponga). Con menos de dos encabezados
 * no se muestra ninguno.
 */
export const TocLayout = ({ children }: { children: ReactNode }) => {
  const [root, setRoot] = useState<HTMLDivElement | null>(null)
  const asideRef = useRef<HTMLElement>(null)
  const items = useHeadings(root)
  const [active, setActive] = useActiveIndex(items)
  const showToc = items.length >= 2

  const go = useCallback(
    (item: TocItem, index: number) => {
      const smooth = !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      item.el.scrollIntoView?.({ block: 'start', behavior: smooth ? 'smooth' : 'auto' })
      window.history.replaceState(null, '', `#${item.id}`)
      setActive(index)
      root?.querySelectorAll<HTMLDetailsElement>('details[data-toc-mobile]').forEach(d => {
        d.open = false
      })
    },
    [root, setActive],
  )

  // Índices largos: la barra se desplaza sola para mantener a la vista el encabezado vigente.
  useEffect(() => {
    const nav = asideRef.current
    const link = nav?.querySelector<HTMLElement>('a[aria-current="location"]')
    if (!nav || !link) return
    const top = link.offsetTop - nav.offsetTop
    if (top < nav.scrollTop + 40 || top + link.offsetHeight > nav.scrollTop + nav.clientHeight - 40) {
      nav.scrollTop = top - nav.clientHeight / 2
    }
  }, [active, items])
  const value = useMemo(() => ({ items, active, go }), [items, active, go])

  return (
    <TocContext.Provider value={value}>
      <div className={showToc ? 'mx-auto max-w-6xl lg:grid lg:grid-cols-[minmax(0,48rem)_15rem] lg:justify-center lg:gap-12' : 'mx-auto max-w-3xl'}>
        <div ref={setRoot} className="min-w-0">
          {children}
        </div>
        {showToc && (
          <aside className="hidden lg:block" aria-label="Índice del contenido">
            <nav ref={asideRef} className="toc-aside" aria-label="Índice de encabezados">
              <p className="toc-title mono">
                <ListTree size={14} aria-hidden="true" /> En esta página
              </p>
              <TocList items={items} active={active} onGo={go} />
            </nav>
          </aside>
        )}
      </div>
    </TocContext.Provider>
  )
}

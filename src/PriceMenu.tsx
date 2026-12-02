import { useEffect, useState } from 'react'
import type { PriceMenuItem, PriceMenuResponse } from './types/priceMenu'
import imageGelX from './imports/WhatsApp_Image_2026-07-30_at_21.49.16__1_.jpeg'
import imageAcrylic from './imports/WhatsApp_Image_2026-07-30_at_21.49.16__2_.jpeg'
import imageBuilder from './imports/WhatsApp_Image_2026-07-30_at_21.49.17__1_.jpeg'
import imageExtensions from './imports/WhatsApp_Image_2026-07-30_at_21.49.17__2_.jpeg'
import imageFinishing from './imports/WhatsApp_Image_2026-07-30_at_21.49.18__1_.jpeg'
import { formatNaira } from './data/services'

export type PriceMenuState = {
  items: PriceMenuItem[]
  status: 'loading' | 'ready' | 'error'
}

export function usePriceMenu(): PriceMenuState {
  const [state, setState] = useState<PriceMenuState>({ items: [], status: 'loading' })

  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/menu', {
      signal: controller.signal,
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    })
      .then(async (response) => {
        if (!response.ok) throw new Error('MENU_UNAVAILABLE')
        return response.json() as Promise<PriceMenuResponse>
      })
      .then((data) => {
        if (!Array.isArray(data.items)) throw new Error('MENU_UNAVAILABLE')
        setState({ items: data.items, status: 'ready' })
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') return
        setState({ items: [], status: 'error' })
      })
    return () => controller.abort()
  }, [])

  return state
}

export function getPriceMenuFallbackImage(category: string) {
  const normalized = category.toLowerCase()
  if (normalized.includes('gel x')) return imageGelX
  if (normalized.includes('acrylic')) return imageAcrylic
  if (normalized.includes('builder')) return imageBuilder
  if (normalized.includes('extension')) return imageExtensions
  return imageFinishing
}

export function formatServiceDuration(minutes: number | null) {
  if (!minutes) return 'Duration not listed'
  const hours = Math.floor(minutes / 60)
  const remainingMinutes = minutes % 60
  if (hours && remainingMinutes) return `${hours} hr ${remainingMinutes} min`
  if (hours) return `${hours} ${hours === 1 ? 'hr' : 'hrs'}`
  return `${remainingMinutes} min`
}

type PriceMenuListProps = {
  items: PriceMenuItem[]
  actionLabel: string
} & (
  | {
      selectedIds: string[]
      onToggle: (item: PriceMenuItem) => void
    }
  | {
      onSelect: (item: PriceMenuItem) => void
    }
)

export function PriceMenuList(props: PriceMenuListProps) {
  const { items, actionLabel } = props
  const selectedIds = 'selectedIds' in props ? props.selectedIds : []
  const groups = items.reduce<Record<string, PriceMenuItem[]>>((result, item) => {
    const group = result[item.category] ?? []
    group.push(item)
    result[item.category] = group
    return result
  }, {})

  return (
    <div className="visual-price-menu">
      {Object.entries(groups).map(([category, categoryItems], categoryIndex) => (
        <section className="visual-price-category" key={category} aria-labelledby={`menu-category-${category.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}`}>
          <h3 id={`menu-category-${category.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}`}>
            <span aria-hidden="true">{String(categoryIndex + 1).padStart(2, '0')}</span>
            {category}
          </h3>
          <div className="visual-price-rows">
            {categoryItems.map((item) => {
              const selected = selectedIds.includes(item.id)
              const fallback = getPriceMenuFallbackImage(item.category)
              return (
                <button
                  type="button"
                  className={`visual-price-row ${selected ? 'is-selected' : ''}`}
                  key={item.id}
                  onClick={() => {
                    if ('onToggle' in props) props.onToggle(item)
                    else props.onSelect(item)
                  }}
                  aria-pressed={'selectedIds' in props ? selected : undefined}
                  aria-label={`${actionLabel}: ${item.name}, ${formatNaira(item.price)}`}
                >
                  <img
                    className="visual-price-image"
                    src={item.image || fallback}
                    alt={`${item.name} nail design`}
                    loading="lazy"
                    decoding="async"
                    onError={(event) => {
                      if (event.currentTarget.src !== fallback) event.currentTarget.src = fallback
                    }}
                  />
                  <span className="visual-price-copy">
                    <strong>{item.name}</strong>
                    <span className="visual-price-meta">
                      {item.length && <span>{item.length}</span>}
                      <span className="visual-price-duration"><span aria-hidden="true">◷</span> {formatServiceDuration(item.durationMinutes)}</span>
                    </span>
                  </span>
                  <strong className="visual-price-amount">{formatNaira(item.price)}</strong>
                  <span className="visual-price-action" aria-hidden="true">{selected ? '✓' : '+'}</span>
                </button>
              )
            })}
          </div>
        </section>
      ))}
    </div>
  )
}

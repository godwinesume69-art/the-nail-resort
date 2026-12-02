import { useEffect, useState } from 'react'
import { DEFAULT_HOMEPAGE_IMAGES } from './defaultHomepageImages'
import type { HomepageContentResponse, HomepageImages } from './types/homepage'

const MAX_IMAGE_BYTES = 4 * 1024 * 1024
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
const LOOKBOOK_SLOTS = DEFAULT_HOMEPAGE_IMAGES.lookbook.map((_, index) =>
  `lookbook-${String(index + 1).padStart(2, '0')}`,
)
const SLOTS = [
  { id: 'hero', label: 'Hero image', fallback: DEFAULT_HOMEPAGE_IMAGES.hero },
  { id: 'about-primary', label: 'About / Studio primary image', fallback: DEFAULT_HOMEPAGE_IMAGES.aboutPrimary },
  { id: 'about-secondary', label: 'About / Studio secondary image', fallback: DEFAULT_HOMEPAGE_IMAGES.aboutSecondary },
  ...LOOKBOOK_SLOTS.map((id, index) => ({
    id,
    label: `Lookbook ${String(index + 1).padStart(2, '0')}`,
    fallback: DEFAULT_HOMEPAGE_IMAGES.lookbook[index],
  })),
]

type SlotId = typeof SLOTS[number]['id']

async function responseError(response: Response, fallback: string) {
  try {
    const body = await response.json() as { message?: string }
    return body.message || fallback
  } catch {
    return fallback
  }
}

function slotImage(images: HomepageImages, slot: SlotId) {
  if (slot === 'hero') return images.hero
  if (slot === 'about-primary') return images.aboutPrimary
  if (slot === 'about-secondary') return images.aboutSecondary
  const index = Number(slot.slice('lookbook-'.length)) - 1
  return images.lookbook[index] ?? null
}

export default function AdminHomepageContent() {
  const [images, setImages] = useState<HomepageImages>({
    hero: null,
    aboutPrimary: null,
    aboutSecondary: null,
    lookbook: Array.from({ length: 8 }, () => null),
  })
  const [loading, setLoading] = useState(true)
  const [savingSlot, setSavingSlot] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/admin/homepage', {
      credentials: 'same-origin',
      cache: 'no-store',
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) throw new Error(await responseError(response, 'Could not load homepage images.'))
        return response.json() as Promise<HomepageContentResponse>
      })
      .then((data) => setImages(data.images))
      .catch((loadError: unknown) => {
        if (loadError instanceof DOMException && loadError.name === 'AbortError') return
        setError(loadError instanceof Error ? loadError.message : 'Could not load homepage images.')
      })
      .finally(() => setLoading(false))
    return () => controller.abort()
  }, [])

  const uploadImage = async (slot: SlotId, event: React.ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget
    const file = input.files?.[0]
    input.value = ''
    if (!file) return
    if (!IMAGE_TYPES.includes(file.type)) {
      setError('Choose a JPEG, PNG, WebP, or GIF image.')
      return
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setError('Choose an image up to 4 MB.')
      return
    }

    setSavingSlot(slot)
    setError('')
    setNotice('')
    try {
      const response = await fetch(`/api/admin/homepage/images/${slot}`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': file.type, Accept: 'application/json' },
        body: file,
      })
      if (!response.ok) throw new Error(await responseError(response, 'Homepage image could not be uploaded.'))
      const data = await response.json() as HomepageContentResponse
      setImages(data.images)
      setNotice(`${SLOTS.find((item) => item.id === slot)?.label} updated.`)
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : 'Homepage image could not be uploaded.')
    } finally {
      setSavingSlot('')
    }
  }

  const clearImage = async (slot: SlotId) => {
    setSavingSlot(slot)
    setError('')
    setNotice('')
    try {
      const response = await fetch(`/api/admin/homepage/images/${slot}`, {
        method: 'DELETE',
        credentials: 'same-origin',
      })
      if (!response.ok) throw new Error(await responseError(response, 'Homepage image could not be cleared.'))
      const data = await response.json() as HomepageContentResponse
      setImages(data.images)
      setNotice(`${SLOTS.find((item) => item.id === slot)?.label} cleared. The original image will display.`)
    } catch (clearError) {
      setError(clearError instanceof Error ? clearError.message : 'Homepage image could not be cleared.')
    } finally {
      setSavingSlot('')
    }
  }

  if (loading) return <p className="studio-admin-loading" role="status">Loading homepage content…</p>

  return (
    <section className="studio-admin-homepage" aria-label="Homepage content and images">
      <header className="studio-admin-panel-heading">
        <div>
          <p className="eyebrow">HOMEPAGE CONTENT / IMAGES</p>
          <h2>Manage homepage photography</h2>
        </div>
      </header>
      <p className="studio-admin-form-note">Replacing an image changes only its source. If an image is cleared or unavailable, the original bundled photo remains in use.</p>
      {error && <p className="studio-admin-error" role="alert">{error}</p>}
      {notice && <p className="studio-admin-menu-notice" role="status">{notice}</p>}
      <div className="studio-admin-homepage-grid">
        {SLOTS.map((slot) => {
          const currentImage = slotImage(images, slot.id)
          return (
            <article className="studio-admin-homepage-card" key={slot.id}>
              <h3>{slot.label}</h3>
              <img
                src={currentImage || slot.fallback}
                alt={`${slot.label} preview`}
                onError={(event) => {
                  if (event.currentTarget.src !== new URL(slot.fallback, window.location.href).href) {
                    event.currentTarget.src = slot.fallback
                  }
                }}
              />
              <span>{currentImage ? 'Custom image saved' : 'Original fallback image'}</span>
              <label>
                <span>{savingSlot === slot.id ? 'Uploading…' : 'Upload or replace image'}</span>
                <input
                  type="file"
                  accept={IMAGE_TYPES.join(',')}
                  disabled={savingSlot !== ''}
                  onChange={(event) => void uploadImage(slot.id, event)}
                />
              </label>
              {currentImage && (
                <button
                  type="button"
                  className="studio-admin-secondary-button"
                  disabled={savingSlot !== ''}
                  onClick={() => void clearImage(slot.id)}
                >
                  Clear to original image
                </button>
              )}
            </article>
          )
        })}
      </div>
    </section>
  )
}

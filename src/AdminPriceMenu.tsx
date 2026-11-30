import { useEffect, useState } from 'react'
import { formatNaira } from './data/services'
import { formatServiceDuration, getPriceMenuFallbackImage } from './PriceMenu'
import type { PriceMenuItem, PriceMenuItemInput, PriceMenuResponse } from './types/priceMenu'

const MAX_MENU_IMAGE_BYTES = 4 * 1024 * 1024
const MENU_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']

const EMPTY_FORM: PriceMenuItemInput = {
  name: '',
  category: '',
  length: '',
  price: 0,
  durationMinutes: null,
  image: '',
  published: true,
}

async function getErrorMessage(response: Response, fallback: string) {
  try {
    const body = await response.json() as { message?: string }
    return body.message || fallback
  } catch {
    return fallback
  }
}

function formFromItem(item: PriceMenuItem): PriceMenuItemInput {
  return {
    name: item.name,
    category: item.category,
    length: item.length,
    price: item.price,
    durationMinutes: item.durationMinutes,
    image: item.image,
    published: item.published,
  }
}

export default function AdminPriceMenu() {
  const [items, setItems] = useState<PriceMenuItem[]>([])
  const [form, setForm] = useState<PriceMenuItemInput>(EMPTY_FORM)
  const [editingId, setEditingId] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [uploadingImage, setUploadingImage] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const loadItems = async (signal?: AbortSignal) => {
    setLoading(true)
    setError('')
    try {
      const response = await fetch('/api/admin/menu', {
        credentials: 'same-origin',
        cache: 'no-store',
        signal,
      })
      if (!response.ok) throw new Error(await getErrorMessage(response, 'Could not load price-menu items.'))
      const data = await response.json() as PriceMenuResponse
      setItems(data.items)
    } catch (loadError) {
      if (loadError instanceof DOMException && loadError.name === 'AbortError') return
      setError(loadError instanceof Error ? loadError.message : 'Could not load price-menu items.')
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }

  useEffect(() => {
    const controller = new AbortController()
    void loadItems(controller.signal)
    return () => controller.abort()
  }, [])

  const updateForm = (key: keyof PriceMenuItemInput, value: string | number | boolean | null) => {
    setForm((current) => ({ ...current, [key]: value }))
  }

  const handleImageUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget
    const file = input.files?.[0]
    input.value = ''
    if (!file) return
    if (!MENU_IMAGE_TYPES.includes(file.type)) {
      setError('Choose a JPEG, PNG, WebP, or GIF image.')
      return
    }
    if (file.size > MAX_MENU_IMAGE_BYTES) {
      setError('Choose an image smaller than 4 MB.')
      return
    }

    setUploadingImage(true)
    setError('')
    setNotice('')
    try {
      const response = await fetch('/api/admin/menu/images', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': file.type, Accept: 'application/json' },
        body: file,
      })
      if (!response.ok) throw new Error(await getErrorMessage(response, 'The image could not be uploaded.'))
      const result = await response.json() as { image?: string }
      if (!result.image || !result.image.startsWith('/api/menu/images/')) {
        throw new Error('The image upload response was invalid.')
      }
      updateForm('image', result.image)
      setNotice('Image uploaded. Save the menu item to apply it.')
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : 'The image could not be uploaded.')
    } finally {
      setUploadingImage(false)
    }
  }

  const resetForm = () => {
    setEditingId('')
    setForm(EMPTY_FORM)
    setNotice('')
  }

  const handleSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSaving(true)
    setError('')
    setNotice('')

    const payload = {
      ...form,
      price: Number(form.price),
      durationMinutes: form.durationMinutes === null ? null : Number(form.durationMinutes),
    }
    try {
      const response = await fetch(editingId ? `/api/admin/menu/${encodeURIComponent(editingId)}` : '/api/admin/menu', {
        method: editingId ? 'PATCH' : 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      if (!response.ok) throw new Error(await getErrorMessage(response, 'The price-menu item could not be saved.'))
      await loadItems()
      const notice = editingId ? 'Price-menu item updated.' : 'Price-menu item created.'
      resetForm()
      setNotice(notice)
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'The price-menu item could not be saved.')
    } finally {
      setSaving(false)
    }
  }

  const editItem = (item: PriceMenuItem) => {
    setEditingId(item.id)
    setForm(formFromItem(item))
    setError('')
    setNotice('')
  }

  const changePublished = async (item: PriceMenuItem) => {
    setError('')
    setNotice('')
    try {
      const response = await fetch(`/api/admin/menu/${encodeURIComponent(item.id)}`, {
        method: 'PATCH',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...formFromItem(item), published: !item.published }),
      })
      if (!response.ok) throw new Error(await getErrorMessage(response, 'The publication status could not be changed.'))
      await loadItems()
      setNotice(item.published ? 'Item unpublished from the public menu.' : 'Item published to the public menu.')
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : 'The publication status could not be changed.')
    }
  }

  const deleteItem = async (item: PriceMenuItem) => {
    if (!window.confirm(`Permanently delete “${item.name}” from the price menu? This cannot be undone.`)) return
    setError('')
    setNotice('')
    try {
      const response = await fetch(`/api/admin/menu/${encodeURIComponent(item.id)}`, {
        method: 'DELETE',
        credentials: 'same-origin',
      })
      if (!response.ok) throw new Error(await getErrorMessage(response, 'The price-menu item could not be deleted.'))
      if (editingId === item.id) resetForm()
      await loadItems()
      setNotice('Price-menu item deleted.')
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : 'The price-menu item could not be deleted.')
    }
  }

  return (
    <section className="studio-admin-menu" aria-labelledby="admin-menu-title">
      <header className="studio-admin-panel-heading">
        <div>
          <p className="eyebrow">CATALOGUE MANAGEMENT</p>
          <h2 id="admin-menu-title">Price menu</h2>
        </div>
        <button type="button" className="studio-admin-secondary-button" onClick={resetForm}>
          Add item
        </button>
      </header>

      <div className="studio-admin-menu-layout">
        <form className="studio-admin-menu-form" onSubmit={(event) => void handleSave(event)}>
          <h3>{editingId ? 'Edit menu item' : 'New menu item'}</h3>
          <label htmlFor="menu-item-image">Image URL</label>
          <input
            id="menu-item-image"
            type="text"
            inputMode="url"
            autoComplete="url"
            placeholder="https://… or /images/…"
            value={form.image}
            disabled={saving || uploadingImage}
            onChange={(event) => updateForm('image', event.target.value)}
          />
          <p className="studio-admin-form-note">Existing HTTPS URLs and same-site image paths are supported.</p>
          <label htmlFor="menu-item-image-upload">Upload Image</label>
          <input
            id="menu-item-image-upload"
            type="file"
            accept={MENU_IMAGE_TYPES.join(',')}
            disabled={saving || uploadingImage}
            onChange={(event) => void handleImageUpload(event)}
          />
          <p className="studio-admin-form-note">
            {uploadingImage ? 'Uploading image…' : 'JPEG, PNG, WebP, or GIF up to 4 MB.'}
          </p>
          {form.image && (
            <img className="studio-admin-menu-image-preview" src={form.image} alt="Menu item preview" />
          )}

          <label htmlFor="menu-item-name">Name</label>
          <input
            id="menu-item-name"
            type="text"
            maxLength={120}
            required
            value={form.name}
            onChange={(event) => updateForm('name', event.target.value)}
          />

          <label htmlFor="menu-item-category">Category</label>
          <input
            id="menu-item-category"
            type="text"
            maxLength={80}
            required
            value={form.category}
            onChange={(event) => updateForm('category', event.target.value)}
          />

          <label htmlFor="menu-item-length">Length / Type</label>
          <input
            id="menu-item-length"
            type="text"
            maxLength={80}
            placeholder="Optional for one-size services"
            value={form.length}
            onChange={(event) => updateForm('length', event.target.value)}
          />

          <div className="studio-admin-menu-form-grid">
            <div>
              <label htmlFor="menu-item-duration">Duration (minutes)</label>
              <input
                id="menu-item-duration"
                type="number"
                min={1}
                max={720}
                step={1}
                required={!editingId}
                value={form.durationMinutes ?? ''}
                onChange={(event) => updateForm('durationMinutes', event.target.value === '' ? null : Number(event.target.value))}
              />
              {editingId && form.durationMinutes === null && (
                <p className="studio-admin-form-note">Duration not configured; enter the studio's actual service time when known.</p>
              )}
            </div>
            <div>
              <label htmlFor="menu-item-price">Price (₦)</label>
              <input
                id="menu-item-price"
                type="number"
                min={1}
                max={1_000_000}
                step={1}
                required
                value={form.price || ''}
                onChange={(event) => updateForm('price', Number(event.target.value))}
              />
            </div>
          </div>

          <label className="studio-admin-menu-published">
            <input
              type="checkbox"
              checked={form.published}
              onChange={(event) => updateForm('published', event.target.checked)}
            />
            <span>Published on public menu</span>
          </label>

          {error && <p className="studio-admin-error" role="alert">{error}</p>}
          {notice && <p className="studio-admin-menu-notice" role="status">{notice}</p>}
          <div className="studio-admin-menu-form-actions">
            <button type="submit" disabled={saving || uploadingImage}>
              {saving ? 'Saving…' : uploadingImage ? 'Uploading image…' : 'Save item'}
            </button>
            {editingId && <button type="button" className="studio-admin-secondary-button" onClick={resetForm}>Cancel edit</button>}
          </div>
        </form>

        <div className="studio-admin-menu-list" aria-live="polite">
          <div className="studio-admin-menu-list-heading">
            <h3>Current items</h3>
            <span>{items.length}</span>
          </div>
          {loading && <p className="studio-admin-empty" role="status">Loading price menu…</p>}
          {!loading && !error && items.length === 0 && <p className="studio-admin-empty">No price-menu items yet.</p>}
          {items.map((item) => (
            <article className="studio-admin-menu-item" key={item.id}>
              <img
                src={item.image || getPriceMenuFallbackImage(item.category)}
                alt=""
                loading="lazy"
                onError={(event) => {
                  const fallback = getPriceMenuFallbackImage(item.category)
                  if (event.currentTarget.src !== fallback) event.currentTarget.src = fallback
                }}
              />
              <div className="studio-admin-menu-item-copy">
                <div className="studio-admin-menu-item-heading">
                  <strong>{item.name}</strong>
                  <span className={`studio-admin-menu-state ${item.published ? 'is-published' : ''}`}>
                    {item.published ? 'Published' : 'Unpublished'}
                  </span>
                </div>
                <span>{item.category}{item.length ? ` · ${item.length}` : ''}</span>
                <span>{formatServiceDuration(item.durationMinutes)} · {formatNaira(item.price)}</span>
                <div className="studio-admin-menu-item-actions">
                  <button type="button" onClick={() => editItem(item)}>Edit</button>
                  <button type="button" onClick={() => void changePublished(item)}>
                    {item.published ? 'Unpublish' : 'Publish'}
                  </button>
                  <button type="button" className="is-destructive" onClick={() => void deleteItem(item)}>Delete</button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}

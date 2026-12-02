import { useCallback, useEffect, useState } from 'react'
import type {
  AdminBookingListResponse,
  AdminBookingRecord,
  ApiErrorResponse,
} from './types/booking'
import { formatNaira } from './data/services'
import AdminPriceMenu from './AdminPriceMenu'
import AdminSchedule from './AdminSchedule'
import AdminHomepageContent from './AdminHomepageContent'
import {
  AdminBookingDetails,
  AdminBookingVerification,
  BOOKING_STATUS_LABELS,
  type AdminAction,
} from './AdminBookingDetails'

async function readError(response: Response, fallback: string) {
  try {
    const body = await response.json() as ApiErrorResponse
    return body.message || fallback
  } catch {
    return fallback
  }
}

export default function AdminPage({ onExit }: { onExit: () => void }) {
  const [adminEmail, setAdminEmail] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [authenticated, setAuthenticated] = useState(false)
  const [checkingSession, setCheckingSession] = useState(true)
  const [submittingLogin, setSubmittingLogin] = useState(false)
  const [loginError, setLoginError] = useState('')
  const [bookings, setBookings] = useState<AdminBookingRecord[]>([])
  const [stats, setStats] = useState<AdminBookingListResponse['stats']>({
    total: 0,
    pending: 0,
    awaitingDeposit: 0,
    confirmed: 0,
    completed: 0,
  })
  const [selectedBookingId, setSelectedBookingId] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [dateFilter, setDateFilter] = useState('')
  const [search, setSearch] = useState('')
  const [loadingBookings, setLoadingBookings] = useState(false)
  const [bookingError, setBookingError] = useState('')
  const [deletingBookingId, setDeletingBookingId] = useState('')
  const [activeAction, setActiveAction] = useState<AdminAction | null>(null)
  const [activeTab, setActiveTab] = useState<'dashboard' | 'bookings' | 'verify' | 'menu' | 'schedule' | 'homepage'>('dashboard')

  const selectedBooking = bookings.find((booking) => booking.bookingId === selectedBookingId) ?? null

  useEffect(() => {
    let active = true
    fetch('/api/admin/session', { credentials: 'same-origin', cache: 'no-store' })
      .then(async (response) => {
        if (!response.ok) return null
        return response.json() as Promise<{ admin: { email: string } }>
      })
      .then((session) => {
        if (!active || !session) return
        setAdminEmail(session.admin.email)
        setAuthenticated(true)
      })
      .catch(() => {
        if (active) setLoginError('Unable to connect to the studio service. Please try again.')
      })
      .finally(() => {
        if (active) setCheckingSession(false)
      })
    return () => {
      active = false
    }
  }, [])

  const loadBookings = useCallback(async (signal?: AbortSignal) => {
    if (!authenticated) return
    setLoadingBookings(true)
    setBookingError('')
    const query = new URLSearchParams()
    if (statusFilter !== 'all') query.set('status', statusFilter)
    if (dateFilter) query.set('date', dateFilter)
    if (search.trim()) query.set('search', search.trim())

    try {
      const response = await fetch(`/api/admin/bookings?${query}`, {
        credentials: 'same-origin',
        cache: 'no-store',
        signal,
      })
      if (!response.ok) throw new Error(await readError(response, 'Could not load appointment requests.'))
      const data = await response.json() as AdminBookingListResponse
      setBookings(data.bookings)
      setStats(data.stats)
      setSelectedBookingId((current) =>
        data.bookings.some((booking) => booking.bookingId === current)
          ? current
          : data.bookings[0]?.bookingId ?? '',
      )
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return
      setBookingError(error instanceof Error ? error.message : 'Could not load appointment requests.')
    } finally {
      if (!signal?.aborted) setLoadingBookings(false)
    }
  }, [authenticated, dateFilter, search, statusFilter])

  useEffect(() => {
    const controller = new AbortController()
    const timeout = window.setTimeout(() => void loadBookings(controller.signal), 180)
    return () => {
      window.clearTimeout(timeout)
      controller.abort()
    }
  }, [loadBookings])

  const handleLogin = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSubmittingLogin(true)
    setLoginError('')
    try {
      const response = await fetch('/api/admin/login', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      })
      if (!response.ok) throw new Error(await readError(response, 'Sign-in failed. Check your credentials.'))
      const data = await response.json() as { admin: { email: string } }
      setAdminEmail(data.admin.email)
      setAuthenticated(true)
      setPassword('')
    } catch (error) {
      setLoginError(error instanceof Error ? error.message : 'Sign-in failed. Please try again.')
    } finally {
      setSubmittingLogin(false)
    }
  }

  const handleLogout = async () => {
    try {
      const response = await fetch('/api/admin/logout', {
        method: 'POST',
        credentials: 'same-origin',
      })
      if (!response.ok) throw new Error(await readError(response, 'Could not sign out.'))
      setAuthenticated(false)
      setAdminEmail('')
      setBookings([])
      setSelectedBookingId('')
      setActiveTab('dashboard')
    } catch (error) {
      setBookingError(error instanceof Error ? error.message : 'Could not sign out.')
    }
  }

  const runAction = async (
    action: AdminAction,
    targetBooking: AdminBookingRecord | null = selectedBooking,
  ): Promise<AdminBookingRecord | undefined> => {
    if (!targetBooking) return undefined
    setActiveAction(action)
    setBookingError('')
    try {
      const response = await fetch(`/api/admin/bookings/${encodeURIComponent(targetBooking.bookingId)}/status`, {
        method: 'PATCH',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      })
      if (!response.ok) throw new Error(await readError(response, 'The booking could not be updated.'))
      const data = await response.json() as { booking: AdminBookingRecord }
      setBookings((current) => current.map((booking) =>
        booking.bookingId === data.booking.bookingId ? data.booking : booking,
      ))
      void loadBookings()
      return data.booking
    } catch (error) {
      setBookingError(error instanceof Error ? error.message : 'The booking could not be updated.')
      return undefined
    } finally {
      setActiveAction(null)
    }
  }

  const deleteCompletedBooking = async (booking: AdminBookingRecord) => {
    if (!window.confirm(`Permanently delete completed booking ${booking.bookingId}? This cannot be undone.`)) return
    setDeletingBookingId(booking.bookingId)
    setBookingError('')
    try {
      const response = await fetch(`/api/admin/bookings/${encodeURIComponent(booking.bookingId)}`, {
        method: 'DELETE',
        credentials: 'same-origin',
      })
      if (!response.ok) throw new Error(await readError(response, 'The completed booking could not be deleted.'))
      setBookings((current) => current.filter((item) => item.bookingId !== booking.bookingId))
      setStats((current) => ({
        ...current,
        total: Math.max(0, current.total - 1),
        completed: Math.max(0, current.completed - 1),
      }))
      setSelectedBookingId((current) => current === booking.bookingId ? '' : current)
      await loadBookings()
    } catch (error) {
      setBookingError(error instanceof Error ? error.message : 'The completed booking could not be deleted.')
    } finally {
      setDeletingBookingId('')
    }
  }

  if (checkingSession) {
    return (
      <main className="studio-admin-shell">
        <p role="status">Checking studio access…</p>
      </main>
    )
  }

  if (!authenticated) {
    return (
      <main className="studio-admin-shell">
        <section className="studio-admin-login">
          <button type="button" className="studio-admin-back" onClick={onExit}>← Return to THE NAIL RESORT</button>
          <p className="eyebrow">THE NAIL RESORT · STUDIO</p>
          <h1>Studio access</h1>
          <p>Sign in to review and manage appointment requests.</p>
          <form onSubmit={handleLogin}>
            <label htmlFor="admin-email">Admin email</label>
            <input
              id="admin-email"
              type="email"
              autoComplete="username"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
            <label htmlFor="admin-password">Password</label>
            <input
              id="admin-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
            {loginError && <p className="studio-admin-error" role="alert">{loginError}</p>}
            <button type="submit" disabled={submittingLogin}>
              {submittingLogin ? 'Signing in…' : 'SIGN IN'}
            </button>
          </form>
        </section>
      </main>
    )
  }

  return (
    <main className="studio-admin-shell">
      <header className="studio-admin-header">
        <div>
          <p className="eyebrow">THE NAIL RESORT · STUDIO</p>
          <h1>
            {activeTab === 'dashboard' ? 'Dashboard'
              : activeTab === 'bookings' ? 'Bookings'
                : activeTab === 'verify' ? 'Verify booking'
                  : activeTab === 'schedule' ? 'Studio schedule'
                    : activeTab === 'homepage' ? 'Homepage images'
                      : 'Price menu'}
          </h1>
        </div>
        <div className="studio-admin-account">
          <span>{adminEmail}</span>
          <button type="button" onClick={() => void handleLogout()}>Sign out</button>
          <button type="button" onClick={onExit}>Exit studio</button>
        </div>
      </header>

      <nav className="studio-admin-nav" aria-label="Studio dashboard">
        {([
          ['dashboard', 'Dashboard'],
          ['bookings', 'Bookings'],
          ['verify', 'Verify booking'],
          ['menu', 'Price menu'],
          ['schedule', 'Studio schedule'],
          ['homepage', 'Homepage images'],
        ] as const).map(([id, label]) => (
          <button
            type="button"
            key={id}
            className={activeTab === id ? 'is-active' : ''}
            aria-current={activeTab === id ? 'page' : undefined}
            onClick={() => setActiveTab(id)}
          >
            {label}
          </button>
        ))}
      </nav>

      {activeTab === 'dashboard' && (
        <section className="studio-admin-dashboard" aria-label="Booking totals">
          <div className="studio-admin-stats">
            {[
              ['Total bookings', stats.total],
              ['Pending', stats.pending],
              ['Awaiting deposit', stats.awaitingDeposit],
              ['Confirmed', stats.confirmed],
              ['Completed', stats.completed],
            ].map(([label, count]) => (
              <div className="studio-admin-stat" key={label}>
                <span>{label}</span>
                <strong>{count}</strong>
              </div>
            ))}
          </div>
          <div className="studio-admin-dashboard-actions">
            <button type="button" onClick={() => setActiveTab('bookings')}>Open bookings</button>
            <button type="button" className="studio-admin-secondary-button" onClick={() => setActiveTab('verify')}>Verify a booking</button>
          </div>
        </section>
      )}

      {activeTab === 'bookings' && (
        <>
          {bookingError && <p className="studio-admin-error" role="alert">{bookingError}</p>}
          <section className="studio-admin-workspace">
            <div className="studio-admin-list-panel">
              <div className="studio-admin-filters">
                <label>
                  <span className="sr-only">Search bookings</span>
                  <input
                    type="search"
                    placeholder="Search name, phone or Booking ID"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                  />
                </label>
                <label>
                  <span className="sr-only">Filter by status</span>
                  <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
                    <option value="all">All statuses</option>
                    <option value="pending">Pending</option>
                    <option value="awaiting_deposit">Awaiting deposit</option>
                    <option value="confirmed">Confirmed</option>
                    <option value="completed">Completed</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </label>
                <label>
                  <span className="sr-only">Filter by appointment date</span>
                  <input type="date" value={dateFilter} onChange={(event) => setDateFilter(event.target.value)} />
                </label>
              </div>

              {loadingBookings && <p className="studio-admin-loading" role="status">Loading appointment requests…</p>}
              {!loadingBookings && !bookingError && bookings.length === 0 && (
                <p className="studio-admin-empty">No appointment requests match these filters.</p>
              )}
              <div className="studio-admin-booking-list">
                {bookings.map((booking) => (
                  <div className="studio-admin-booking-entry" key={booking.bookingId}>
                    <button
                      className={`studio-admin-booking-item ${booking.bookingId === selectedBookingId ? 'is-selected' : ''}`}
                      type="button"
                      onClick={() => setSelectedBookingId(booking.bookingId)}
                      aria-pressed={booking.bookingId === selectedBookingId}
                    >
                      <span className="studio-admin-booking-top">
                        <strong>{booking.customer.name}</strong>
                        <span className={`studio-admin-status status-${booking.bookingStatus}`}>
                          {BOOKING_STATUS_LABELS[booking.bookingStatus]}
                        </span>
                      </span>
                      <span>{booking.appointment.localDate} · {booking.appointment.localTime}</span>
                      <span className="studio-admin-booking-bottom">
                        <span>
                          {booking.selectedServices?.length
                            ? booking.selectedServices.map((item) =>
                                `${item.service}${item.length !== 'Not applicable' ? ` · ${item.length}` : ''}`,
                              ).join(', ')
                            : `${booking.service} · ${booking.length}`}
                        </span>
                        <strong>{formatNaira(booking.total)}</strong>
                      </span>
                      <span className="studio-admin-booking-id">{booking.bookingId}</span>
                    </button>
                    {booking.bookingStatus === 'completed' && (
                      <button
                        type="button"
                        className="studio-admin-delete-booking"
                        onClick={() => void deleteCompletedBooking(booking)}
                        disabled={deletingBookingId !== ''}
                        aria-label={`Delete completed booking ${booking.bookingId}`}
                      >
                        {deletingBookingId === booking.bookingId ? 'Deleting…' : 'Delete'}
                      </button>
                    )}
                  </div>
                ))}
              </div>
              <p className="studio-admin-list-note">Showing up to 150 matching requests.</p>
            </div>

            {selectedBooking ? (
              <AdminBookingDetails
                booking={selectedBooking}
                activeAction={activeAction}
                onAction={runAction}
              />
            ) : (
              <aside className="studio-admin-detail">
                <p className="studio-admin-empty">Select an appointment request to review its details.</p>
              </aside>
            )}
          </section>
        </>
      )}

      {activeTab === 'verify' && (
        <>
          {bookingError && <p className="studio-admin-error" role="alert">{bookingError}</p>}
          <AdminBookingVerification activeAction={activeAction} onAction={runAction} />
        </>
      )}

      {activeTab === 'menu' && <AdminPriceMenu />}
      {activeTab === 'schedule' && <AdminSchedule />}
      {activeTab === 'homepage' && <AdminHomepageContent />}
    </main>
  )
}

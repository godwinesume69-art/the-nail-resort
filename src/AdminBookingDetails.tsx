import { useState } from 'react'
import type { AdminBookingRecord, BookingStatus, DepositStatus } from './types/booking'
import { DESIGN_OPTIONS, formatNaira } from './data/services'

export type AdminAction = 'confirm_deposit' | 'confirm_booking' | 'mark_completed' | 'cancel'

export const BOOKING_STATUS_LABELS: Record<BookingStatus, string> = {
  pending: 'Awaiting review',
  awaiting_deposit: 'Awaiting deposit',
  confirmed: 'Confirmed',
  completed: 'Completed',
  cancelled: 'Cancelled',
}

const DEPOSIT_STATUS_LABELS: Record<DepositStatus, string> = {
  not_paid: 'Not paid',
  awaiting_confirmation: 'Awaiting confirmation',
  confirmed: 'Confirmed by studio',
}

interface AdminBookingDetailsProps {
  booking: AdminBookingRecord
  activeAction: AdminAction | null
  onAction: (action: AdminAction, booking: AdminBookingRecord) => Promise<AdminBookingRecord | undefined>
  verification?: boolean
}

function canConfirmBooking(booking: AdminBookingRecord) {
  return ['pending', 'awaiting_deposit'].includes(booking.bookingStatus) &&
    (booking.deposit === 0 || booking.depositStatus === 'confirmed')
}

export function AdminBookingDetails({
  booking,
  activeAction,
  onAction,
  verification = false,
}: AdminBookingDetailsProps) {
  const [actionError, setActionError] = useState('')
  const designLabels = booking.designIds.map((id) => DESIGN_OPTIONS.find((item) => item.id === id)?.label)
  const otherAddOns = booking.addOns.filter((addOn) => !designLabels.includes(addOn))

  const runAction = async (action: AdminAction) => {
    if (action === 'cancel' && !window.confirm(`Cancel booking ${booking.bookingId}?`)) return
    setActionError('')
    const updated = await onAction(action, booking)
    if (!updated) setActionError('The booking action could not be completed.')
  }

  return (
    <aside className="studio-admin-detail" aria-live="polite">
      {verification && <p className="studio-admin-found-label" role="status">BOOKING FOUND</p>}
      <div className="studio-admin-detail-header">
        <div>
          <p className="eyebrow">{verification ? 'VERIFIED BOOKING' : 'BOOKING DETAILS'}</p>
          <h2>{booking.customer.name}</h2>
        </div>
        <span className={`studio-admin-status status-${booking.bookingStatus}`}>
          {BOOKING_STATUS_LABELS[booking.bookingStatus]}
        </span>
      </div>
      <p className="studio-admin-detail-id">{booking.bookingId}</p>
      <dl className="studio-admin-detail-grid">
        <div><dt>Customer</dt><dd>{booking.customer.name}</dd></div>
        <div><dt>Phone</dt><dd><a href={`tel:${booking.customer.phone}`}>{booking.customer.phone}</a></dd></div>
        <div><dt>Email</dt><dd><a href={`mailto:${booking.customer.email}`}>{booking.customer.email}</a></dd></div>
        <div><dt>Appointment</dt><dd>{booking.appointment.localDate}<br />{booking.appointment.localTime}</dd></div>
        <div><dt>Timezone</dt><dd>{booking.timezone}</dd></div>
        <div>
          <dt>Services</dt>
          <dd>
            {booking.selectedServices?.length
              ? booking.selectedServices.map((item) => (
                  <div key={item.menuItemId ?? `${item.service}-${item.length}`}>
                    {item.service}{item.length !== 'Not applicable' ? ` — ${item.length}` : ''}
                    {` — ${formatNaira(item.price - (item.refillDiscount ?? 0))}`}
                  </div>
                ))
              : booking.service}
          </dd>
        </div>
        {!booking.selectedServices?.length && (
          <div><dt>Length / Type</dt><dd>{booking.length}{booking.refill ? ' · Refill' : ''}</dd></div>
        )}
        {booking.selectedServices?.length && booking.refill && (
          <div><dt>Refill</dt><dd>Discount applied to services with length options</dd></div>
        )}
        <div>
          <dt>Design</dt>
          <dd>
            {booking.designIds.length
              ? booking.designIds.map((id) => {
                  const design = DESIGN_OPTIONS.find((item) => item.id === id)
                  return (
                    <div key={id}>
                      {design ? `${design.label} — ${formatNaira(design.price)}` : id}
                    </div>
                  )
                })
              : 'None'}
          </dd>
        </div>
        <div><dt>Add-ons</dt><dd>{otherAddOns.length ? otherAddOns.join(', ') : 'None'}</dd></div>
        <div><dt>Total</dt><dd>{formatNaira(booking.total)}</dd></div>
        <div><dt>Deposit</dt><dd>{booking.deposit > 0 ? formatNaira(booking.deposit) : 'Not paid'}</dd></div>
        <div><dt>Deposit status</dt><dd>{DEPOSIT_STATUS_LABELS[booking.depositStatus]}</dd></div>
        <div><dt>Balance</dt><dd>{formatNaira(booking.balance)}</dd></div>
        <div><dt>Booking status</dt><dd>{BOOKING_STATUS_LABELS[booking.bookingStatus]}</dd></div>
        <div>
          <dt>Created</dt>
          <dd>{new Intl.DateTimeFormat('en-NG', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(booking.createdAt))}</dd>
        </div>
      </dl>
      {booking.bookingStatus === 'cancelled' && (
        <p className="studio-admin-disclaimer">This booking exists but is cancelled and is no longer active.</p>
      )}
      {actionError && <p className="studio-admin-error" role="alert">{actionError}</p>}
      <div className="studio-admin-actions">
        {booking.bookingStatus === 'awaiting_deposit' && booking.depositStatus === 'awaiting_confirmation' && (
          <button type="button" onClick={() => void runAction('confirm_deposit')} disabled={activeAction !== null}>
            {activeAction === 'confirm_deposit' ? 'Updating…' : 'Confirm deposit'}
          </button>
        )}
        {canConfirmBooking(booking) && (
          <button type="button" onClick={() => void runAction('confirm_booking')} disabled={activeAction !== null}>
            {activeAction === 'confirm_booking' ? 'Updating…' : 'Confirm booking'}
          </button>
        )}
        {booking.bookingStatus === 'confirmed' && (
          <button type="button" onClick={() => void runAction('mark_completed')} disabled={activeAction !== null}>
            {activeAction === 'mark_completed' ? 'Updating…' : 'Mark completed'}
          </button>
        )}
        {!['cancelled', 'completed'].includes(booking.bookingStatus) && (
          <button className="studio-admin-cancel" type="button" onClick={() => void runAction('cancel')} disabled={activeAction !== null}>
            {activeAction === 'cancel' ? 'Updating…' : 'Cancel booking'}
          </button>
        )}
      </div>
      <p className="studio-admin-disclaimer">
        Deposit confirmation is a manual studio action.
      </p>
    </aside>
  )
}

interface AdminBookingVerificationProps {
  activeAction: AdminAction | null
  onAction: AdminBookingDetailsProps['onAction']
}

export function AdminBookingVerification({ activeAction, onAction }: AdminBookingVerificationProps) {
  const [bookingId, setBookingId] = useState('')
  const [booking, setBooking] = useState<AdminBookingRecord | null>(null)
  const [state, setState] = useState<'idle' | 'loading' | 'found' | 'not-found' | 'error'>('idle')

  const verify = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setBooking(null)
    setState('loading')
    try {
      const response = await fetch(`/api/admin/bookings/${encodeURIComponent(bookingId.trim())}`, {
        credentials: 'same-origin',
        cache: 'no-store',
      })
      if (response.status === 404) {
        setState('not-found')
        return
      }
      if (!response.ok) {
        setState('error')
        return
      }
      const data = await response.json() as { booking: AdminBookingRecord }
      setBooking(data.booking)
      setState('found')
    } catch {
      setState('error')
    }
  }

  const runVerifiedAction: AdminBookingDetailsProps['onAction'] = async (action, currentBooking) => {
    const updated = await onAction(action, currentBooking)
    if (updated) setBooking(updated)
    return updated
  }

  return (
    <section className="studio-admin-verify" aria-labelledby="verify-booking-title">
      <header className="studio-admin-panel-heading">
        <div>
          <p className="eyebrow">BOOKING LOOKUP</p>
          <h2 id="verify-booking-title">Verify booking</h2>
        </div>
      </header>
      <form className="studio-admin-verify-form" onSubmit={(event) => void verify(event)}>
        <label htmlFor="verify-booking-id">Booking ID</label>
        <div>
          <input
            id="verify-booking-id"
            type="text"
            value={bookingId}
            maxLength={32}
            autoCapitalize="characters"
            placeholder="TNS-261129-7Q4K"
            required
            onChange={(event) => setBookingId(event.target.value.trim())}
          />
          <button type="submit" disabled={state === 'loading'}>
            {state === 'loading' ? 'Verifying…' : 'Verify'}
          </button>
        </div>
      </form>

      {state === 'not-found' && <p className="studio-admin-verify-message" role="status">BOOKING NOT FOUND</p>}
      {state === 'error' && <p className="studio-admin-error" role="alert">Could not verify this booking right now. Please try again.</p>}
      {state === 'found' && booking && (
        <AdminBookingDetails
          booking={booking}
          activeAction={activeAction}
          onAction={runVerifiedAction}
          verification
        />
      )}
    </section>
  )
}

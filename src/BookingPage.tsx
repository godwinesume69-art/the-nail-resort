import { useState, useEffect, useRef } from 'react'
import {
  DESIGN_OPTIONS,
  PER_FINGER_ADD_ONS,
  REFILL_DISCOUNT,
  formatNaira,
  getDepositBreakdown,
} from './data/services'
import { PriceMenuList, usePriceMenu } from './PriceMenu'
import type {
  BookingStatus,
  BookingSelectedService,
  BookingPublicRecord,
  CreateBookingResponse,
  CreateBookingRequest,
  DepositChoice,
  DepositStatus,
} from './types/booking'
import type { PriceMenuItem } from './types/priceMenu'

function useReveal() {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          el.classList.add('in')
          obs.disconnect()
        }
      },
      { threshold: 0.08 },
    )
    obs.observe(el)
    return () => obs.disconnect()
  }, [])
  return ref
}

function Eyebrow({ children, left }: { children: React.ReactNode; left?: boolean }) {
  return (
    <div className="flex items-center gap-3" style={{ justifyContent: left ? 'flex-start' : 'center', marginBottom: 16 }}>
      <div style={{ width: 28, height: 1, background: 'var(--gold)', flexShrink: 0 }} />
      <span className="eyebrow">{children}</span>
      <div style={{ width: 28, height: 1, background: 'var(--gold)', flexShrink: 0 }} />
    </div>
  )
}

function SectionTitle({ children, light, center = true }: { children: React.ReactNode; light?: boolean; center?: boolean }) {
  return (
    <h2 className="font-serif" style={{
      fontSize: 'clamp(1.9rem, 4vw, 3.1rem)',
      fontWeight: 600,
      color: light ? 'var(--bg)' : 'var(--ink)',
      lineHeight: 1.14,
      letterSpacing: '-0.01em',
      textAlign: center ? 'center' : 'left',
    }}>{children}</h2>
  )
}

interface BookingPageProps {
  onBack: () => void
  initialMenuItemId?: string
}

type AvailabilitySlot = {
  start: string
  end: string
  available: boolean
}

type AvailabilityState = 'idle' | 'loading' | 'available' | 'empty' | 'error'
type BookingRequestData = {
  bookingId: string
  menuItemId: string
  selectedServices: BookingSelectedService[]
  depositChoice: DepositChoice
  serviceId: string
  lengthId?: string
  refill: boolean
  designIds: string[]
  flowerFingers: number
  accessoryFingers: number
  customer: {
    name: string
    phone: string
    email: string
  }
  appointment: {
    date: string
    start: string
    end: string
    localDate: string
    localTime: string
  }
  service: string
  length: string
  addOns: string[]
  total: number
  deposit: number
  depositStatus: DepositStatus
  balance: number
  timezone: string
  bookingStatus: BookingStatus
}

const PAYMENT_DETAILS = {
  bankName: 'Access Bank',
  accountName: 'Chidimma Codlins Aghara',
  accountNumber: '1873253003',
  referenceInstructions: '',
}

const BOOKING_ID_CHARACTERS = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'

function generateBookingId() {
  if (!globalThis.crypto?.getRandomValues) {
    throw new Error('Secure random number generation is unavailable.')
  }
  const randomBytes = new Uint8Array(8)
  globalThis.crypto.getRandomValues(randomBytes)
  const date = new Date().toISOString().slice(2, 10).replace(/-/g, '')
  const code = Array.from(randomBytes, (byte) => BOOKING_ID_CHARACTERS[byte % BOOKING_ID_CHARACTERS.length]).join('')
  return `TNS-${date}-${code}`
}

function escapeCalendarText(value: string) {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;')
}

function formatCalendarDate(iso: string) {
  return new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
}

export default function BookingPage({ onBack, initialMenuItemId = '' }: BookingPageProps) {
  const ref = useReveal()
  const { items: menuItems, status: menuStatus } = usePriceMenu()
  const [step, setStep] = useState(1)
  const [selectedMenuItemIds, setSelectedMenuItemIds] = useState<string[]>(
    initialMenuItemId ? [initialMenuItemId] : [],
  )
  const [refill, setRefill] = useState(false)
  const [selectedDesigns, setSelectedDesigns] = useState<string[]>([])
  const [flowerFingers, setFlowerFingers] = useState(0)
  const [accessoryFingers, setAccessoryFingers] = useState(0)
  const [depositChoice, setDepositChoice] = useState<DepositChoice | null>(null)
  const [transferReported, setTransferReported] = useState(false)
  const [submittingBooking, setSubmittingBooking] = useState(false)
  const [bookingRequest, setBookingRequest] = useState<BookingRequestData | null>(null)
  const [requestError, setRequestError] = useState('')
  const [validationAttempt, setValidationAttempt] = useState(0)
  const [availabilityState, setAvailabilityState] = useState<AvailabilityState>('idle')
  const [availabilitySlots, setAvailabilitySlots] = useState<AvailabilitySlot[]>([])
  const [availabilityRetry, setAvailabilityRetry] = useState(0)
  const [availabilityTimezone, setAvailabilityTimezone] = useState('UTC')
  const availabilityRequestRef = useRef(0)
  const availabilityControllerRef = useRef<AbortController | null>(null)
  const bookingIdRef = useRef('')
  const retryAvailability = () => {
    setAvailabilityState('loading')
    setAvailabilityRetry((value) => value + 1)
  }

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [step])

  useEffect(() => {
    if (menuStatus !== 'ready' || menuItems.length === 0) return
    setSelectedMenuItemIds((current) => {
      const availableIds = new Set(menuItems.map((item) => item.id))
      const validIds = current.filter((id) => availableIds.has(id))
      if (initialMenuItemId && availableIds.has(initialMenuItemId) && !validIds.includes(initialMenuItemId)) {
        validIds.unshift(initialMenuItemId)
      }
      return validIds.length > 0 ? validIds : [menuItems[0].id]
    })
  }, [initialMenuItemId, menuItems, menuStatus])

  const [form, setForm] = useState({
    name: '',
    phone: '',
    email: '',
    address: '',
    date: '',
    time: '',
    technician: '',
    notes: '',
  })

  const selectedMenuItems = selectedMenuItemIds.flatMap((id) => {
    const item = menuItems.find((menuItem) => menuItem.id === id)
    return item ? [item] : []
  })
  const hasLengths = selectedMenuItems.some((item) => Boolean(item.length))
  const basePrice = selectedMenuItems.reduce((sum, item) => sum + item.price, 0)
  const refillDiscount = refill
    ? selectedMenuItems.reduce((sum, item) => sum + (item.length ? Math.min(REFILL_DISCOUNT, item.price) : 0), 0)
    : 0
  const servicePrice = basePrice - refillDiscount
  const designPrice = selectedDesigns.reduce((sum, id) => sum + (DESIGN_OPTIONS.find(d => d.id === id)?.price ?? 0), 0)
  const flowerPrice = flowerFingers * PER_FINGER_ADD_ONS.find((item) => item.id === 'texturedFlower')!.pricePerFinger
  const accessoryPrice = accessoryFingers * PER_FINGER_ADD_ONS.find((item) => item.id === 'accessories')!.pricePerFinger
  const totalPrice = servicePrice + designPrice + flowerPrice + accessoryPrice
  const depositBreakdown = getDepositBreakdown(totalPrice)
  const hasPaymentDetails = Boolean(
    PAYMENT_DETAILS.bankName && PAYMENT_DETAILS.accountName && PAYMENT_DETAILS.accountNumber,
  )

  useEffect(() => {
    if (refill && !hasLengths) setRefill(false)
  }, [hasLengths, refill])

  const can1 = selectedMenuItems.length > 0
  const canSchedule = Boolean(form.date) && Boolean(form.time)
  const canDetails = Boolean(form.name.trim()) && Boolean(form.phone.trim()) && Boolean(form.email.trim()) &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)
  const can2 = canSchedule && canDetails
  const canSubmit = can1 && can2 && depositChoice !== null &&
    (depositChoice === 'no_deposit' || (transferReported && hasPaymentDetails))
  const formatSelectedTime = (iso: string) =>
    iso
      ? new Intl.DateTimeFormat('en-NG', {
          hour: 'numeric',
          minute: '2-digit',
          hour12: true,
          timeZone: availabilityTimezone,
        }).format(new Date(iso))
      : 'Not selected'

  const invalidateBookingRequest = () => {
    setBookingRequest(null)
    bookingIdRef.current = ''
    setRequestError('')
  }

  const createBookingRequestData = (bookingId: string, choice: DepositChoice): BookingRequestData => {
    if (selectedMenuItems.length === 0) throw new Error('Choose a service from the current studio menu.')
    const slot = availabilitySlots.find((availableSlot) => availableSlot.start === form.time)
    const startTimestamp = slot ? Date.parse(slot.start) : Number.NaN
    const endTimestamp = slot ? Date.parse(slot.end) : Number.NaN
    if (!slot || !slot.available || !Number.isFinite(startTimestamp) || !Number.isFinite(endTimestamp) || endTimestamp <= startTimestamp) {
      throw new Error('The selected availability slot is no longer available.')
    }

    const startDate = new Date(slot.start)
    const localDate = new Intl.DateTimeFormat('en-NG', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: availabilityTimezone,
    }).format(startDate)
    const addOns = [
      ...(refill ? ['Refill'] : []),
      ...selectedDesigns.flatMap((id) => {
        const design = DESIGN_OPTIONS.find((item) => item.id === id)
        return design ? [design.label] : []
      }),
      ...(flowerFingers > 0 ? [`Textured Flower (${flowerFingers} finger${flowerFingers === 1 ? '' : 's'})`] : []),
      ...(accessoryFingers > 0 ? [`Accessories (${accessoryFingers} finger${accessoryFingers === 1 ? '' : 's'})`] : []),
    ]
    const depositAmounts = getDepositBreakdown(totalPrice)
    const isDeposit = choice === 'deposit'
    const selectedServices: BookingSelectedService[] = selectedMenuItems.map((item) => ({
      menuItemId: item.id,
      serviceId: item.id,
      service: item.name,
      ...(item.length ? { lengthId: item.length.toLowerCase().replace(/[^a-z0-9]+/g, '-') } : {}),
      length: item.length || 'Not applicable',
      price: item.price,
      ...(refill && item.length ? { refillDiscount: Math.min(REFILL_DISCOUNT, item.price) } : {}),
    }))
    const primaryService = selectedMenuItems[0]

    return {
      bookingId,
      menuItemId: primaryService.id,
      selectedServices,
      depositChoice: choice,
      serviceId: primaryService.id,
      ...(primaryService.length ? { lengthId: primaryService.length.toLowerCase().replace(/[^a-z0-9]+/g, '-') } : {}),
      refill,
      designIds: selectedDesigns,
      flowerFingers,
      accessoryFingers,
      customer: {
        name: form.name,
        phone: form.phone,
        email: form.email,
      },
      appointment: {
        date: form.date,
        start: slot.start,
        end: slot.end,
        localDate,
        localTime: formatSelectedTime(slot.start),
      },
      service: primaryService.name,
      length: primaryService.length || 'Not applicable',
      addOns,
      total: totalPrice,
      deposit: isDeposit ? depositAmounts.deposit : 0,
      depositStatus: isDeposit ? 'awaiting_confirmation' : 'not_paid',
      balance: isDeposit ? depositAmounts.balance : totalPrice,
      timezone: availabilityTimezone,
      bookingStatus: isDeposit ? 'awaiting_deposit' : 'pending',
    }
  }

  useEffect(() => {
    if (!form.date) {
      availabilityRequestRef.current += 1
      availabilityControllerRef.current?.abort()
      setAvailabilityState('idle')
      setAvailabilitySlots([])
      return
    }

    availabilityRequestRef.current += 1
    const requestId = availabilityRequestRef.current
    availabilityControllerRef.current?.abort()
    const controller = new AbortController()
    availabilityControllerRef.current = controller
    setAvailabilityState('loading')
    setAvailabilitySlots([])
    setForm((current) => ({ ...current, time: '' }))

    fetch(`/api/availability?date=${encodeURIComponent(form.date)}`, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    })
      .then(async (response) => {
        if (!response.ok) throw new Error('AVAILABILITY_UNAVAILABLE')
        return response.json() as Promise<{ timezone?: string; slots?: AvailabilitySlot[] }>
      })
      .then((data) => {
        if (requestId !== availabilityRequestRef.current) return
        const slots = (data.slots ?? []).filter((slot) => slot.available)
        setAvailabilityTimezone(data.timezone ?? 'UTC')
        setAvailabilitySlots(slots)
        setAvailabilityState(slots.length > 0 ? 'available' : 'empty')
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') return
        if (requestId !== availabilityRequestRef.current) return
        setAvailabilityState('error')
        setAvailabilitySlots([])
      })

    return () => controller.abort()
  }, [form.date, availabilityRetry])

  const toggleDesign = (id: string) => {
    invalidateBookingRequest()
    setSelectedDesigns(prev => prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id])
  }

  const selectMenuItem = (item: PriceMenuItem) => {
    invalidateBookingRequest()
    setSelectedMenuItemIds((current) => {
      if (current.includes(item.id)) {
        if (current.length === 1) return current
        return current.filter((id) => id !== item.id)
      }
      return [...current, item.id]
    })
  }

  const up = (key: keyof typeof form, value: string) => {
    invalidateBookingRequest()
    setForm(prev => ({ ...prev, [key]: value }))
  }

  const toggleRefill = () => {
    invalidateBookingRequest()
    setRefill((current) => !current)
  }

  const adjustFingerCount = (type: 'flower' | 'accessory', amount: number) => {
    invalidateBookingRequest()
    if (type === 'flower') {
      setFlowerFingers((current) => Math.min(10, Math.max(0, current + amount)))
    } else {
      setAccessoryFingers((current) => Math.min(10, Math.max(0, current + amount)))
    }
  }

  const buildSummaryText = (booking: BookingRequestData) => {
    const designAddOns = booking.designIds.flatMap((id) => {
      const design = DESIGN_OPTIONS.find((item) => item.id === id)
      return design ? [`${design.label} — ${formatNaira(design.price)}`] : []
    })
    const otherAddOns = booking.addOns.filter((addOn) =>
      addOn !== 'Refill' &&
      !booking.designIds.some((id) => DESIGN_OPTIONS.find((design) => design.id === id)?.label === addOn),
    )
    const lines = [
      'THE NAIL RESORT — APPOINTMENT REQUEST',
      `Booking ID: ${booking.bookingId}`,
      '',
      'Customer Information:',
      `• Name: ${booking.customer.name}`,
      `• Phone: ${booking.customer.phone}`,
      `• Email: ${booking.customer.email}`,
      '',
      'Appointment:',
      `• Date: ${booking.appointment.localDate}`,
      `• Time: ${booking.appointment.localTime} (${booking.timezone})`,
      '',
      'Service:',
      ...booking.selectedServices.map((item) =>
        `• ${item.service}${item.length !== 'Not applicable' ? ` — ${item.length}` : ''} — ${formatNaira(item.price - (item.refillDiscount ?? 0))}`,
      ),
      ...(booking.selectedServices.length === 0
        ? [`• ${booking.service}`, `• Length / Type: ${booking.length}`]
        : []),
      ...designAddOns.map((design) => `• Design: ${design}`),
      `• Other add-ons: ${otherAddOns.length > 0 ? otherAddOns.join(', ') : 'None'}`,
      '',
      `Total: ${formatNaira(booking.total)}`,
      `Deposit: ${booking.deposit > 0 ? formatNaira(booking.deposit) : 'Not paid'}`,
      `Deposit Status: ${
        booking.depositStatus === 'awaiting_confirmation'
          ? 'AWAITING CONFIRMATION BY THE NAIL RESORT'
          : booking.depositStatus === 'confirmed'
            ? 'CONFIRMED BY THE NAIL RESORT'
            : 'NOT PAID'
      }`,
      `Balance: ${formatNaira(booking.balance)}`,
      '',
      booking.bookingStatus === 'confirmed'
        ? 'The Nail Resort has confirmed this appointment.'
        : 'This appointment request is not confirmed.',
    ]
    return lines.join('\n')
  }

  const handleSubmitBooking = async () => {
    if (!canSubmit || !depositChoice || submittingBooking) return
    setRequestError('')
    try {
      const bookingId = bookingIdRef.current || generateBookingId()
      bookingIdRef.current = bookingId
      const request = createBookingRequestData(bookingId, depositChoice)
      const apiRequest: CreateBookingRequest = {
        bookingId: request.bookingId,
        menuItemId: request.menuItemId,
        selectedServices: request.selectedServices,
        customer: request.customer,
        appointment: {
          date: request.appointment.date,
          startTime: request.appointment.start,
          endTime: request.appointment.end,
          timezone: request.timezone,
        },
        serviceId: request.serviceId,
        ...(request.lengthId ? { lengthId: request.lengthId } : {}),
        refill: request.refill,
        addOns: {
          designIds: request.designIds,
          flowerFingers: request.flowerFingers,
          accessoryFingers: request.accessoryFingers,
        },
        depositChoice,
        depositStatus: request.depositStatus === 'confirmed' ? 'awaiting_confirmation' : request.depositStatus,
        total: request.total,
        deposit: request.deposit,
        balance: request.balance,
      }

      setSubmittingBooking(true)
      const response = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(apiRequest),
      })
      if (!response.ok) {
        let message = 'Your request could not be saved. Please try again.'
        try {
          const error = await response.json() as { message?: string }
          message = error.message || message
        } catch {
          // Keep the customer-facing error generic when the server response is not readable.
        }
        throw new Error(message)
      }

      const data = await response.json() as CreateBookingResponse
      const saved = data.booking
      const receipt: BookingRequestData = {
        ...request,
        customer: saved.customer,
        depositChoice: saved.depositChoice,
        appointment: {
          date: saved.appointment.date,
          start: saved.appointment.startTime,
          end: saved.appointment.endTime,
          localDate: saved.appointment.localDate,
          localTime: saved.appointment.localTime,
        },
        service: saved.service,
        length: saved.length,
        selectedServices: saved.selectedServices ?? request.selectedServices,
        addOns: saved.addOns,
        total: saved.total,
        deposit: saved.deposit,
        depositStatus: saved.depositStatus,
        balance: saved.balance,
        timezone: saved.timezone,
        bookingStatus: saved.bookingStatus,
      }
      setBookingRequest(receipt)
      setStep(5)
    } catch (error) {
      if (error instanceof Error && error.message === 'Secure random number generation is unavailable.') {
        setRequestError('Secure request generation is unavailable on this device. Please contact The Nail Resort.')
      } else {
        setRequestError(error instanceof Error ? error.message : 'Your request could not be saved. Please try again.')
      }
    } finally {
      setSubmittingBooking(false)
    }
  }

  const handleAddToCalendar = (booking: BookingRequestData) => {
    const description = [
      `Booking ID: ${booking.bookingId}`,
      `Customer: ${booking.customer.name}`,
      `Services: ${booking.selectedServices.map((item) => `${item.service}${item.length !== 'Not applicable' ? ` — ${item.length}` : ''}`).join(', ') || booking.service}`,
      ...(booking.selectedServices.length === 0 ? [`Length / Type: ${booking.length}`] : []),
      `Add-ons: ${booking.addOns.length > 0 ? booking.addOns.join(', ') : 'None'}`,
      `Local time: ${booking.appointment.localTime} (${booking.timezone})`,
      booking.bookingStatus === 'confirmed'
        ? 'Appointment confirmed by The Nail Resort.'
        : 'Appointment request only — not confirmed by The Nail Resort.',
    ].join('\n')
    const event = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//THE NAIL RESORT//Appointment//EN',
      'CALSCALE:GREGORIAN',
      'BEGIN:VEVENT',
      `UID:${booking.bookingId}@thenailresort`,
      `DTSTAMP:${formatCalendarDate(new Date().toISOString())}`,
      `DTSTART:${formatCalendarDate(booking.appointment.start)}`,
      `DTEND:${formatCalendarDate(booking.appointment.end)}`,
      `SUMMARY:${escapeCalendarText(`THE NAIL RESORT — ${booking.selectedServices.map((item) => item.service).join(', ') || booking.service}`)}`,
      `DESCRIPTION:${escapeCalendarText(description)}`,
      `STATUS:${booking.bookingStatus === 'confirmed' ? 'CONFIRMED' : 'TENTATIVE'}`,
      'END:VEVENT',
      'END:VCALENDAR',
      '',
    ].join('\r\n')
    const file = new Blob([event], { type: 'text/calendar;charset=utf-8' })
    const url = URL.createObjectURL(file)
    const link = document.createElement('a')
    link.href = url
    link.download = `${booking.bookingId}.ics`
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const resetForAnotherBooking = () => {
    setStep(1)
    setSelectedMenuItemIds([initialMenuItemId || menuItems[0]?.id].filter((id): id is string => Boolean(id)))
    setRefill(false)
    setSelectedDesigns([])
    setFlowerFingers(0)
    setAccessoryFingers(0)
    setDepositChoice(null)
    setTransferReported(false)
    setBookingRequest(null)
    setRequestError('')
    setForm({
      name: '',
      phone: '',
      email: '',
      address: '',
      date: '',
      time: '',
      technician: '',
      notes: '',
    })
    bookingIdRef.current = ''
    bookingIdRef.current = ''
  }

  return (
    <section className="booking-editorial section-safe">
      <div ref={ref} className="reveal section-inner">
        <div className="booking-editorial-header">
          <button onClick={onBack} className="booking-back-link editorial-link" type="button">
            ← Back to Home
          </button>
          <p className="eyebrow">THE NAIL RESORT</p>
          <h1 className="type-section">Book your <em>appointment.</em></h1>
          <p>Choose your service and preferred details in a few calm, simple steps.</p>
        </div>

        {step < 5 && (
          <nav className="booking-progress" aria-label="Booking progress">
            {[
              ['01', 'Service'],
              ['02', 'Schedule'],
              ['03', 'Your details'],
              ['04', 'Review'],
            ].map(([number, label], index) => {
              const currentStep = index + 1
              const isComplete = step > currentStep
              const isCurrent = step === currentStep
              return (
                <button
                  type="button"
                  key={number}
                  onClick={() => isComplete && setStep(currentStep)}
                  className={`${isComplete ? 'is-complete' : ''} ${isCurrent ? 'is-current' : ''}`}
                  aria-current={isCurrent ? 'step' : undefined}
                  disabled={!isComplete && !isCurrent}
                >
                  <span>{number}</span>
                  <small>{label}</small>
                </button>
              )
            })}
          </nav>
        )}

        <div className={`pricing-grid ${step === 5 ? 'has-receipt' : ''}`}>
          <div>
            {step === 1 && (
              <>
                <div className="pricing-card" style={{ padding: '28px 30px', marginBottom: 24 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
                    <div>
                      <div className="eyebrow">Step 1</div>
                      <h3 className="font-serif" style={{ marginTop: 10, fontSize: '1.55rem', color: 'var(--ink)' }}>Select Nail Service</h3>
                    </div>
                    <span className="font-sans" style={{ color: 'var(--gold)', fontSize: '0.85rem', letterSpacing: '0.18em' }}>Choose one or more services</span>
                  </div>
                  {menuStatus === 'loading' && (
                    <p className="price-menu-state" role="status">Loading the current studio menu…</p>
                  )}
                  {menuStatus === 'error' && (
                    <p className="price-menu-state" role="alert">The studio menu is temporarily unavailable. Please try again later.</p>
                  )}
                  {menuStatus === 'ready' && menuItems.length === 0 && (
                    <p className="price-menu-state">The studio menu is being updated.</p>
                  )}
                  {menuStatus === 'ready' && menuItems.length > 0 && (
                    <PriceMenuList
                      items={menuItems}
                      selectedIds={selectedMenuItemIds}
                      actionLabel="Toggle selection"
                      onToggle={selectMenuItem}
                    />
                  )}
                </div>

                <div className="pricing-card" style={{ padding: '24px 30px', marginBottom: 24 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
                    <div>
                      <div className="eyebrow">Refill</div>
                      <h4 className="font-serif" style={{ marginTop: 10, fontSize: '1.18rem', color: 'var(--ink)' }}>Apply refill discount</h4>
                    </div>
                    <label className="pricing-toggle">
                      <input type="checkbox" checked={refill} onChange={toggleRefill} disabled={!hasLengths} />
                      <span className="slider" />
                    </label>
                  </div>
                  <p className="font-sans" style={{ color: hasLengths ? 'var(--muted)' : 'var(--muted-2)', fontSize: '0.87rem', lineHeight: 1.7 }}>
                    {hasLengths
                      ? `Subtract ${formatNaira(REFILL_DISCOUNT)} from each selected service with length options. Other selected services are not discounted.`
                      : 'Refill discount applies only to selected services with length options.'}
                  </p>
                </div>

                <div className="pricing-card" style={{ padding: '28px 30px', marginBottom: 24 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
                    <div>
                      <div className="eyebrow">Step 2</div>
                      <h3 className="font-serif" style={{ marginTop: 10, fontSize: '1.55rem', color: 'var(--ink)' }}>Select Your Designs</h3>
                    </div>
                    <span className="font-sans" style={{ color: 'var(--gold)', fontSize: '0.85rem', letterSpacing: '0.18em' }}>Multiple allowed</span>
                  </div>
                  <div className="pricing-design-grid">
                    {DESIGN_OPTIONS.map(design => {
                      const active = selectedDesigns.includes(design.id)
                      return (
                        <button
                          key={design.id}
                          type="button"
                          className={`pricing-option pricing-option-sm ${active ? 'selected' : ''}`}
                          onClick={() => toggleDesign(design.id)}
                        >
                          <div>
                            <div className="font-serif" style={{ fontSize: '0.95rem', fontWeight: 600 }}>{design.label}</div>
                            <div className="font-sans" style={{ marginTop: 6, fontSize: '0.78rem', color: 'var(--muted)' }}>+ {formatNaira(design.price)}</div>
                          </div>
                          {active && <span className="pricing-check small">✓</span>}
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div className="pricing-card" style={{ padding: '28px 30px', marginBottom: 24 }}>
                  <div style={{ display: 'grid', gap: 20 }}>
                    <div>
                      <div className="eyebrow">Special Options</div>
                      <h3 className="font-serif" style={{ marginTop: 10, fontSize: '1.55rem', color: 'var(--ink)' }}>Textured Flower & Accessories</h3>
                    </div>
                    <div style={{ display: 'grid', gap: 18 }}>
                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center', marginBottom: 10 }}>
                          <div>
                            <div className="font-serif" style={{ fontSize: '1rem', fontWeight: 600 }}>Textured Flower</div>
                            <div className="font-sans" style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>₦1,000 per finger</div>
                          </div>
                          <div className="pricing-counter">
                            <button type="button" onClick={() => adjustFingerCount('flower', -1)}>-</button>
                            <span>{flowerFingers}</span>
                            <button type="button" onClick={() => adjustFingerCount('flower', 1)}>+</button>
                          </div>
                        </div>
                        <p className="font-sans" style={{ color: 'var(--muted)', fontSize: '0.85rem' }}>{flowerFingers} finger{flowerFingers === 1 ? '' : 's'} = {formatNaira(flowerPrice)}</p>
                      </div>

                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center', marginBottom: 10 }}>
                          <div>
                            <div className="font-serif" style={{ fontSize: '1rem', fontWeight: 600 }}>Accessories</div>
                            <div className="font-sans" style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>₦1,000 per finger</div>
                          </div>
                          <div className="pricing-counter">
                            <button type="button" onClick={() => adjustFingerCount('accessory', -1)}>-</button>
                            <span>{accessoryFingers}</span>
                            <button type="button" onClick={() => adjustFingerCount('accessory', 1)}>+</button>
                          </div>
                        </div>
                        <p className="font-sans" style={{ color: 'var(--muted)', fontSize: '0.85rem' }}>{accessoryFingers} finger{accessoryFingers === 1 ? '' : 's'} = {formatNaira(accessoryPrice)}</p>
                      </div>
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button onClick={() => setStep(2)} className="btn btn-primary" disabled={!can1} style={{ opacity: can1 ? 1 : 0.4, cursor: can1 ? 'pointer' : 'not-allowed' }}>
                    Continue to Customer Details →
                  </button>
                </div>
              </>
            )}

            {step === 2 && (
              <div>
                <div className="booking-step-card">
                  <p className="eyebrow">02 — SCHEDULE</p>
                  <h2>Choose your preferred date and time.</h2>
                  <p className="booking-availability-note">Availability is checked against the studio booking schedule.</p>
                  <div className="booking-date-grid">
                    <div className="booking-field">
                      <label htmlFor="appointment-date">Preferred date</label>
                      <input id="appointment-date" type="date" value={form.date} onChange={e => up('date', e.target.value)} min={new Date().toISOString().split('T')[0]} className="input-luxury" aria-describedby={validationAttempt && !form.date ? 'date-error' : undefined} />
                      {validationAttempt > 0 && !form.date && <p id="date-error" className="booking-field-error">Choose a preferred date.</p>}
                    </div>
                    <div className="booking-field">
                      <span className="booking-field-label">Available time</span>
                      {!form.date && <p className="booking-availability-note">Select a date to view availability.</p>}
                      {form.date && availabilityState === 'loading' && (
                        <div className="booking-availability-state" role="status">Loading availability...</div>
                      )}
                      {form.date && availabilityState === 'available' && (
                        <div className="booking-time-grid" role="radiogroup" aria-label="Available appointment times">
                          {availabilitySlots.map((slot) => {
                            const selected = form.time === slot.start
                            const start = new Date(slot.start)
                            const label = new Intl.DateTimeFormat('en-NG', {
                              hour: 'numeric',
                              minute: '2-digit',
                              hour12: true,
                              timeZone: availabilityTimezone,
                            }).format(start)
                            return (
                              <button
                                key={slot.start}
                                type="button"
                                role="radio"
                                aria-checked={selected}
                                className={`booking-time-option ${selected ? 'is-selected' : ''}`}
                                onClick={() => up('time', slot.start)}
                              >
                                {label}
                              </button>
                            )
                          })}
                        </div>
                      )}
                      {form.date && availabilityState === 'empty' && (
                        <div className="booking-availability-state" role="status">No available times for this date.</div>
                      )}
                      {form.date && availabilityState === 'error' && (
                        <div className="booking-availability-state" role="alert">
                          <span>Availability is temporarily unavailable. Please try again.</span>
                          <button type="button" onClick={retryAvailability}>Try Again</button>
                        </div>
                      )}
                      {validationAttempt > 0 && form.date && !form.time && availabilityState === 'available' && (
                        <p className="booking-field-error">Choose an available time.</p>
                      )}
                    </div>
                  </div>
                </div>
                <div className="booking-step-actions">
                  <button onClick={() => setStep(1)} className="btn btn-outline">← Back</button>
                  <button onClick={() => { setValidationAttempt(value => value + 1); if (canSchedule) setStep(3) }} className="btn btn-primary">Continue to Details →</button>
                </div>
              </div>
            )}

            {step === 3 && (
              <div>
                <div className="booking-step-card">
                  <p className="eyebrow">03 — YOUR DETAILS</p>
                  <h2>Tell us who the appointment is for.</h2>
                  <div className="booking-details-grid">
                    <div className="booking-field">
                      <label htmlFor="booking-name">Full name</label>
                      <input id="booking-name" type="text" value={form.name} onChange={e => up('name', e.target.value)} className="input-luxury" placeholder="Enter your full name" aria-invalid={validationAttempt > 0 && !form.name.trim()} aria-describedby={validationAttempt > 0 && !form.name.trim() ? 'name-error' : undefined} />
                      {validationAttempt > 0 && !form.name.trim() && <p id="name-error" className="booking-field-error">Enter your full name.</p>}
                    </div>
                    <div className="booking-field">
                      <label htmlFor="booking-phone">Phone number</label>
                      <input id="booking-phone" type="tel" value={form.phone} onChange={e => up('phone', e.target.value)} className="input-luxury" placeholder="07065 614 650" aria-invalid={validationAttempt > 0 && !form.phone.trim()} aria-describedby={validationAttempt > 0 && !form.phone.trim() ? 'phone-error' : undefined} />
                      {validationAttempt > 0 && !form.phone.trim() && <p id="phone-error" className="booking-field-error">Enter a phone number.</p>}
                    </div>
                    <div className="booking-field booking-field-wide">
                      <label htmlFor="booking-email">Email address</label>
                      <input id="booking-email" type="email" value={form.email} onChange={e => up('email', e.target.value)} className="input-luxury" placeholder="you@email.com" aria-invalid={validationAttempt > 0 && !canDetails} aria-describedby={validationAttempt > 0 && !canDetails ? 'email-error' : undefined} />
                      {validationAttempt > 0 && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email) && <p id="email-error" className="booking-field-error">Enter a valid email address.</p>}
                    </div>
                    <div className="booking-field booking-field-wide">
                      <label htmlFor="booking-notes">Additional notes <span>Optional</span></label>
                      <textarea id="booking-notes" rows={4} value={form.notes} onChange={e => up('notes', e.target.value)} className="input-luxury" placeholder="Any ideas or special requests" />
                    </div>
                  </div>
                </div>
                <div className="booking-step-actions">
                  <button onClick={() => setStep(2)} className="btn btn-outline">← Back</button>
                  <button onClick={() => { setValidationAttempt(value => value + 1); if (canDetails) setStep(4) }} className="btn btn-primary">Review Booking →</button>
                </div>
              </div>
            )}

            {step === 4 && (
              <div className="pricing-card" style={{ padding: '30px 30px', marginBottom: 24 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
                  <div>
                    <div className="eyebrow">Step 4</div>
                    <h3 className="font-serif" style={{ marginTop: 10, fontSize: '1.55rem', color: 'var(--ink)' }}>Booking Summary</h3>
                  </div>
                  <span className="font-sans" style={{ color: 'var(--gold)', fontSize: '0.85rem', letterSpacing: '0.18em' }}>Review before confirm</span>
                </div>
                <div style={{ display: 'grid', gap: 18 }}>
                  <div>
                    <div className="font-sans" style={{ fontSize: '0.75rem', letterSpacing: '0.16em', textTransform: 'uppercase', color: 'var(--muted)', marginBottom: 12 }}>Customer Information</div>
                    <div className="summary-line"><span>Full Name</span><span>{form.name}</span></div>
                    <div className="summary-line"><span>Phone Number</span><span>{form.phone}</span></div>
                    <div className="summary-line"><span>Email</span><span>{form.email}</span></div>
                    <div className="summary-line"><span>Address</span><span>{form.address || 'Optional'}</span></div>
                    <div className="summary-line"><span>Appointment Date</span><span>{form.date}</span></div>
                    <div className="summary-line"><span>Appointment Time</span><span>{formatSelectedTime(form.time)} ({availabilityTimezone})</span></div>
                    <div className="summary-line"><span>Technician Preference</span><span>{form.technician || 'Optional'}</span></div>
                  </div>

                  <div>
                    <div className="font-sans" style={{ fontSize: '0.75rem', letterSpacing: '0.16em', textTransform: 'uppercase', color: 'var(--muted)', marginBottom: 12 }}>Selected Services</div>
                    {selectedMenuItems.map((item) => {
                      const discount = refill && item.length ? Math.min(REFILL_DISCOUNT, item.price) : 0
                      return (
                        <div key={item.id} className="summary-line">
                          <span>{item.name}{item.length ? ` — ${item.length}` : ''}</span>
                          <span>{formatNaira(item.price - discount)}{discount > 0 ? ` (−${formatNaira(discount)} refill)` : ''}</span>
                        </div>
                      )
                    })}
                    <div className="summary-line"><span>Refill</span><span>{refill ? 'Yes' : 'No'}</span></div>
                  </div>

                  <div>
                    <div className="font-sans" style={{ fontSize: '0.75rem', letterSpacing: '0.16em', textTransform: 'uppercase', color: 'var(--muted)', marginBottom: 12 }}>Selected Nail Designs</div>
                    {selectedDesigns.length > 0 ? selectedDesigns.map(id => {
                      const design = DESIGN_OPTIONS.find(d => d.id === id)!
                      return <div key={id} className="summary-line"><span>{design.label}</span><span>+ {formatNaira(design.price)}</span></div>
                    }) : <div className="summary-line"><span>No designs selected</span><span>—</span></div>}
                    {flowerFingers > 0 && <div className="summary-line"><span>Textured Flower ({flowerFingers} finger{flowerFingers === 1 ? '' : 's'})</span><span>+ {formatNaira(flowerPrice)}</span></div>}
                    {accessoryFingers > 0 && <div className="summary-line"><span>Accessories ({accessoryFingers} finger{accessoryFingers === 1 ? '' : 's'})</span><span>+ {formatNaira(accessoryPrice)}</span></div>}
                  </div>
                </div>
                <div className="gold-line" style={{ margin: '24px 0' }} />
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="font-sans" style={{ textTransform: 'uppercase', letterSpacing: '0.16em', color: 'var(--muted)', fontSize: '0.75rem' }}>Grand Total</span>
                  <span className="font-serif" style={{ fontSize: '2rem', color: 'var(--gold)', letterSpacing: '-0.03em' }}>{formatNaira(totalPrice)}</span>
                </div>
                <fieldset className="deposit-choice-group">
                  <legend className="deposit-choice-legend">Choose how you would like to continue</legend>
                  <div className="deposit-choice-grid">
                    <button
                      type="button"
                      className="deposit-choice-card"
                      disabled={submittingBooking}
                      aria-pressed={depositChoice === 'deposit'}
                      onClick={() => {
                        if (depositChoice !== 'deposit') {
                          invalidateBookingRequest()
                          setTransferReported(false)
                        }
                        setDepositChoice('deposit')
                      }}
                    >
                      <span className="deposit-choice-title">Secure my appointment — 60%</span>
                      <span>Pay a 60% deposit to request that your appointment be secured. The slot is not confirmed until The Nail Resort confirms it.</span>
                    </button>
                    <button
                      type="button"
                      className="deposit-choice-card"
                      disabled={submittingBooking}
                      aria-pressed={depositChoice === 'no_deposit'}
                      onClick={() => {
                        if (depositChoice !== 'no_deposit') invalidateBookingRequest()
                        setDepositChoice('no_deposit')
                        setTransferReported(false)
                      }}
                    >
                      <span className="deposit-choice-title">Proceed Without Deposit</span>
                      <span>Continue without paying a deposit. Your appointment request still requires studio confirmation.</span>
                    </button>
                  </div>
                </fieldset>

                {depositChoice === 'deposit' && (
                  <div className="deposit-details" aria-label="Deposit summary and payment details">
                    <div className="deposit-amounts">
                      <div className="summary-line"><span>Total</span><span>{formatNaira(totalPrice)}</span></div>
                      <div className="summary-line"><span>60% Deposit</span><span>{formatNaira(depositBreakdown.deposit)}</span></div>
                      <div className="summary-line"><span>Remaining Balance</span><span>{formatNaira(depositBreakdown.balance)}</span></div>
                    </div>
                    <div className="deposit-payment-info">
                      <h4>Payment Details</h4>
                      <div className="summary-line"><span>Bank / Provider</span><span>{PAYMENT_DETAILS.bankName || 'Not configured'}</span></div>
                      <div className="summary-line"><span>Account Name</span><span>{PAYMENT_DETAILS.accountName || 'Not configured'}</span></div>
                      <div className="summary-line"><span>Account Number</span><span>{PAYMENT_DETAILS.accountNumber || 'Not configured'}</span></div>
                      <div className="summary-line"><span>Reference</span><span>{PAYMENT_DETAILS.referenceInstructions || 'Not configured'}</span></div>
                      {!hasPaymentDetails && (
                        <p className="deposit-status" role="status" aria-live="polite">
                          Verified bank transfer details are not configured here. Contact The Nail Resort before making a transfer.
                        </p>
                      )}
                      {!transferReported ? (
                        <button
                          type="button"
                          className="btn btn-outline deposit-payment-button"
                          disabled={submittingBooking || !hasPaymentDetails}
                          onClick={() => {
                            invalidateBookingRequest()
                            setTransferReported(true)
                          }}
                        >
                          I have made a transfer
                        </button>
                      ) : (
                        <>
                          <p className="deposit-status" role="status" aria-live="polite">
                            Transfer reported. This does not verify payment or submit your appointment request.
                          </p>
                          <button
                            type="button"
                            className="btn btn-primary deposit-payment-button"
                            disabled={!canSubmit || submittingBooking}
                            onClick={() => void handleSubmitBooking()}
                          >
                            {submittingBooking ? 'Submitting appointment request…' : 'Submit Appointment Request'}
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                )}

                {depositChoice === 'no_deposit' && (
                  <div className="deposit-no-payment" aria-live="polite">
                    <div className="summary-line"><span>Deposit</span><span>Not paid</span></div>
                    <div className="summary-line"><span>Balance</span><span>{formatNaira(totalPrice)}</span></div>
                  </div>
                )}

                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 18 }}>
                  <button onClick={() => setStep(3)} className="btn btn-outline" disabled={submittingBooking} style={{ flex: 1 }}>← Back</button>
                  {depositChoice === 'no_deposit' && (
                    <button
                      type="button"
                      onClick={() => void handleSubmitBooking()}
                      className="btn btn-primary"
                      disabled={!canSubmit || submittingBooking}
                      style={{ width: '100%', opacity: canSubmit && !submittingBooking ? 1 : 0.5 }}
                    >
                      {submittingBooking ? 'Submitting appointment request…' : 'Submit Appointment Request'}
                    </button>
                  )}
                </div>
                {depositChoice === 'deposit' && !transferReported && hasPaymentDetails && (
                  <p className="booking-request-status" role="status">
                    Transfer the deposit, then select “I have made a transfer” to continue. Payment is only confirmed by The Nail Resort.
                  </p>
                )}
                {requestError && <p className="booking-field-error" role="alert">{requestError}</p>}
              </div>
            )}

            {step === 5 && bookingRequest && (
              <div className="receipt-screen">
                <article className="booking-receipt" aria-labelledby="booking-receipt-title">
                  <header className="booking-receipt-header">
                    <p className="eyebrow">THE NAIL RESORT</p>
                    <h2 id="booking-receipt-title">APPOINTMENT RECEIPT</h2>
                    <p className="receipt-request-state">
                      {bookingRequest.bookingStatus === 'confirmed'
                        ? 'APPOINTMENT CONFIRMED BY THE STUDIO'
                        : 'REQUEST RECEIVED — AWAITING STUDIO CONFIRMATION'}
                    </p>
                    <div className="receipt-booking-id">
                      <span>Booking ID</span>
                      <strong>{bookingRequest.bookingId}</strong>
                    </div>
                  </header>

                  <div className="receipt-section">
                    <h3>Customer</h3>
                    <div className="receipt-row"><span>Full name</span><span>{bookingRequest.customer.name}</span></div>
                    <div className="receipt-row"><span>Phone</span><span>{bookingRequest.customer.phone}</span></div>
                    <div className="receipt-row"><span>Email</span><span>{bookingRequest.customer.email}</span></div>
                  </div>

                  <div className="receipt-section">
                    <h3>Appointment</h3>
                    <div className="receipt-row"><span>Date</span><span>{bookingRequest.appointment.localDate}</span></div>
                    <div className="receipt-row"><span>Time</span><span>{bookingRequest.appointment.localTime}</span></div>
                    <div className="receipt-row"><span>Timezone</span><span>{bookingRequest.timezone}</span></div>
                  </div>

                  <div className="receipt-section">
                    <h3>Selected services</h3>
                    {bookingRequest.selectedServices.map((item) => (
                      <div className="receipt-row" key={item.menuItemId ?? `${item.service}-${item.length}`}>
                        <span>{item.service}{item.length !== 'Not applicable' ? ` — ${item.length}` : ''}</span>
                        <span>{formatNaira(item.price - (item.refillDiscount ?? 0))}</span>
                      </div>
                    ))}
                    {bookingRequest.selectedServices.length === 0 && (
                      <>
                        <div className="receipt-row"><span>Service</span><span>{bookingRequest.service}</span></div>
                        <div className="receipt-row"><span>Length / Type</span><span>{bookingRequest.length}</span></div>
                      </>
                    )}
                    {bookingRequest.designIds.map((id) => {
                      const design = DESIGN_OPTIONS.find((item) => item.id === id)
                      return design
                        ? <div className="receipt-row" key={id}><span>{design.label}</span><span>{formatNaira(design.price)}</span></div>
                        : null
                    })}
                    <div className="receipt-row">
                      <span>Other add-ons</span>
                      <span>{bookingRequest.addOns.filter((addOn) =>
                        addOn !== 'Refill' &&
                        !bookingRequest.designIds.some((id) => DESIGN_OPTIONS.find((design) => design.id === id)?.label === addOn),
                      ).join(', ') || 'None'}</span>
                    </div>
                    {bookingRequest.refill && (
                      <div className="receipt-row">
                        <span>Refill discount</span>
                        <span>−{formatNaira(bookingRequest.selectedServices.reduce((sum, item) => sum + (item.refillDiscount ?? 0), 0))}</span>
                      </div>
                    )}
                  </div>

                  <div className="receipt-total">
                    <div className="receipt-row"><span>TOTAL</span><strong>{formatNaira(bookingRequest.total)}</strong></div>
                    <div className="receipt-row">
                      <span>DEPOSIT</span>
                      <strong>{bookingRequest.deposit > 0 ? formatNaira(bookingRequest.deposit) : 'Not paid'}</strong>
                    </div>
                    <div className="receipt-row">
                      <span>DEPOSIT STATUS</span>
                      <strong className={bookingRequest.depositStatus === 'awaiting_confirmation' ? 'receipt-pending' : ''}>
                        {bookingRequest.depositStatus === 'awaiting_confirmation'
                          ? 'AWAITING CONFIRMATION BY THE NAIL RESORT'
                          : bookingRequest.depositStatus === 'confirmed'
                            ? 'CONFIRMED BY THE NAIL RESORT'
                            : 'NOT PAID'}
                      </strong>
                    </div>
                    <div className="receipt-row receipt-balance"><span>BALANCE</span><strong>{formatNaira(bookingRequest.balance)}</strong></div>
                  </div>

                  <p className="receipt-disclaimer">
                    {bookingRequest.bookingStatus === 'confirmed'
                      ? 'The Nail Resort has confirmed this appointment.'
                      : 'This receipt records your request only. Your appointment is not confirmed.'}
                    {bookingRequest.depositStatus === 'awaiting_confirmation' && ' The deposit is awaiting confirmation by The Nail Resort.'}
                  </p>
                  <p className="receipt-save-note">Save or screenshot this receipt for your records.</p>
                </article>

                <div className="receipt-actions" aria-label="Receipt actions">
                  <button type="button" className="btn btn-primary" onClick={() => window.print()}>DOWNLOAD RECEIPT</button>
                  <button type="button" className="btn btn-outline" onClick={() => handleAddToCalendar(bookingRequest)}>ADD TO CALENDAR</button>
                </div>
                <p className="receipt-print-note">Use your browser’s print dialog and choose “Save as PDF” to download a copy.</p>

                <div className="receipt-contact">
                  <span>Questions about your request?</span>
                  <a
                    href={`https://wa.me/2347065614650?text=${encodeURIComponent(buildSummaryText(bookingRequest))}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Send request details to The Nail Resort on WhatsApp
                  </a>
                  <a href={`mailto:chidimmacodlins@gmail.com?subject=${encodeURIComponent(`Booking ${bookingRequest.bookingId}`)}`}>
                    Email The Nail Resort
                  </a>
                </div>

                <button type="button" onClick={resetForAnotherBooking} className="btn btn-ghost receipt-new-booking">
                  Create Another Booking
                </button>
              </div>
            )}
          </div>

          <aside className="pricing-summary">
            <div className="pricing-card" style={{ padding: '30px 28px', position: 'sticky', top: 96 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 22 }}>
                <div>
                  <div className="eyebrow">Live Total</div>
                  <h3 className="font-serif" style={{ marginTop: 10, fontSize: '1.35rem', color: 'var(--ink)' }}>Your Price</h3>
                </div>
                <span className="font-sans" style={{ color: 'var(--gold)', fontSize: '0.95rem' }}>{formatNaira(totalPrice)}</span>
              </div>

              <div style={{ display: 'grid', gap: 14, marginBottom: 22 }}>
                <div>
                  <div className="font-sans" style={{ fontSize: '0.75rem', letterSpacing: '0.16em', textTransform: 'uppercase', color: 'var(--muted)' }}>Services</div>
                  {selectedMenuItems.map((item) => {
                    const discount = refill && item.length ? Math.min(REFILL_DISCOUNT, item.price) : 0
                    return (
                      <div key={item.id} className="font-serif" style={{ marginTop: 6, fontSize: '1rem', color: 'var(--ink)' }}>
                        {item.name}{item.length ? ` · ${item.length}` : ''} — {formatNaira(item.price - discount)}
                      </div>
                    )
                  })}
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                  <span className="font-sans" style={{ color: 'var(--muted)' }}>Base Price</span>
                  <span className="font-sans" style={{ fontWeight: 700 }}>{formatNaira(basePrice)}</span>
                </div>
                {refillDiscount > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, color: 'var(--gold)' }}>
                    <span className="font-sans">Refill Discount</span>
                    <span className="font-sans">- {formatNaira(refillDiscount)}</span>
                  </div>
                )}
                {selectedDesigns.map(id => {
                  const item = DESIGN_OPTIONS.find(opt => opt.id === id)!
                  return (
                    <div key={id} style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                      <span className="font-sans">{item.label}</span>
                      <span className="font-sans">+ {formatNaira(item.price)}</span>
                    </div>
                  )
                })}
                {flowerFingers > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                    <span className="font-sans">Textured Flower · {flowerFingers} finger{flowerFingers===1?'':'s'}</span>
                    <span className="font-sans">+ {formatNaira(flowerPrice)}</span>
                  </div>
                )}
                {accessoryFingers > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                    <span className="font-sans">Accessories · {accessoryFingers} finger{accessoryFingers===1?'':'s'}</span>
                    <span className="font-sans">+ {formatNaira(accessoryPrice)}</span>
                  </div>
                )}
              </div>

              <div className="gold-line" style={{ margin: '20px 0' }} />
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="font-sans" style={{ textTransform: 'uppercase', letterSpacing: '0.16em', color: 'var(--muted)', fontSize: '0.75rem' }}>Total</span>
                <span className="font-serif" style={{ fontSize: '2rem', color: 'var(--gold)', letterSpacing: '-0.03em' }}>{formatNaira(totalPrice)}</span>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </section>
  )
}

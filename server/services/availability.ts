import BookingModel from '../models/Booking.js'
import { getAvailabilityConfiguration } from '../config/environment.js'
import { ApiError } from '../errors.js'
import { isValidDateOnly } from '../utils/date.js'

type SlotConfiguration = ReturnType<typeof getAvailabilityConfiguration>
type ExistingBooking = {
  appointment: {
    startTime: Date
    endTime: Date
  }
}

const WEEKDAY_INDEX: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
}

function localDateTimeToDate(date: string, time: string, timezone: string) {
  const [year, month, day] = date.split('-').map(Number)
  const [hour, minute] = time.split(':').map(Number)
  const targetWallClock = Date.UTC(year, month - 1, day, hour, minute)
  let candidate = targetWallClock

  for (let attempt = 0; attempt < 6; attempt += 1) {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(new Date(candidate))
    const values = Object.fromEntries(parts.map((part) => [part.type, part.value]))
    const representedWallClock = Date.UTC(
      Number(values.year),
      Number(values.month) - 1,
      Number(values.day),
      Number(values.hour),
      Number(values.minute),
    )
    const difference = targetWallClock - representedWallClock
    if (difference === 0) return new Date(candidate)
    candidate += difference
  }

  throw new ApiError(400, 'INVALID_APPOINTMENT_DATE', 'The selected local time is not valid for the studio timezone.')
}

export function getSlotKey(date: string, startTime: string) {
  return `${date}|${new Date(startTime).toISOString()}`
}

export function getOccupiedBookingsFilter(date: string, excludeBookingId?: string) {
  return {
    'appointment.date': date,
    bookingStatus: { $nin: ['cancelled', 'completed'] },
    $or: [
      { bookingStatus: 'confirmed' },
      { depositStatus: 'confirmed' },
    ],
    ...(excludeBookingId ? { bookingId: { $ne: excludeBookingId } } : {}),
  }
}

export function generateAvailableSlots(
  date: string,
  configuration: SlotConfiguration,
  existingBookings: ExistingBooking[],
  now = Date.now(),
) {
  const { timezone, durationMinutes, opensAt, closesAt, workingDays } = configuration
  const localNoon = localDateTimeToDate(date, '12:00', timezone)
  const weekday = new Intl.DateTimeFormat('en-US', { timeZone: timezone, weekday: 'short' }).format(localNoon)
  const weekdayIndex = WEEKDAY_INDEX[weekday]
  if (!workingDays.includes(weekdayIndex as (typeof workingDays)[number])) return []

  const openInstant = localDateTimeToDate(date, opensAt, timezone).getTime()
  const closeInstant = localDateTimeToDate(date, closesAt, timezone).getTime()
  const durationMs = durationMinutes * 60_000
  const slots: Array<{ start: string; end: string; available: true }> = []

  for (let start = openInstant; start + durationMs <= closeInstant; start += durationMs) {
    const end = start + durationMs
    if (start < now) continue
    const overlapsBooking = existingBookings.some((booking) => {
      const busyStart = booking.appointment.startTime.getTime()
      const busyEnd = booking.appointment.endTime.getTime()
      return start < busyEnd && end > busyStart
    })
    if (!overlapsBooking) {
      slots.push({
        start: new Date(start).toISOString(),
        end: new Date(end).toISOString(),
        available: true,
      })
    }
  }

  return slots
}

export async function getAvailableSlots(date: string, excludeBookingId?: string) {
  if (!isValidDateOnly(date)) {
    throw new ApiError(400, 'INVALID_DATE', 'Provide a valid appointment date.')
  }

  const configuration = getAvailabilityConfiguration()
  const existingBookings = await BookingModel.find(
    getOccupiedBookingsFilter(date, excludeBookingId),
  ).select('appointment.startTime appointment.endTime')

  return generateAvailableSlots(date, configuration, existingBookings)
}

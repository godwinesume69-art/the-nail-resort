import BookingModel from '../models/Booking.js'
import StudioDateOverrideModel from '../models/StudioDateOverride.js'
import { getAvailabilityConfiguration } from '../config/environment.js'
import { ApiError } from '../errors.js'
import { isValidDateOnly } from '../utils/date.js'
import { getStudioSchedule } from './studioSchedule.js'

type SlotConfiguration = Omit<
  ReturnType<typeof getAvailabilityConfiguration>,
  'durationMinutes' | 'opensAt' | 'closesAt' | 'workingDays'
> & {
  durationMinutes: number
  opensAt: string
  closesAt: string
  workingDays: number[]
  weeklyHours?: Array<{
    dayOfWeek: number
    isOpen: boolean
    openingTime: string
    closingTime: string
  }>
}
type ExistingBooking = {
  appointment: {
    startTime: Date
    endTime: Date
  }
}
type DateOverride = {
  closed?: boolean | null
  openingTime?: string | null
  closingTime?: string | null
  blockedPeriods?: Array<{ startTime: string; endTime: string }>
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
  dateOverride?: DateOverride,
) {
  const { timezone, durationMinutes, workingDays } = configuration
  const localNoon = localDateTimeToDate(date, '12:00', timezone)
  const weekday = new Intl.DateTimeFormat('en-US', { timeZone: timezone, weekday: 'short' }).format(localNoon)
  const weekdayIndex = WEEKDAY_INDEX[weekday]
  const weeklyHours = configuration.weeklyHours?.find((hours) => hours.dayOfWeek === weekdayIndex)
  const weeklyIsOpen = weeklyHours?.isOpen ?? workingDays.includes(weekdayIndex as (typeof workingDays)[number])
  const isOpen = dateOverride?.closed === true
    ? false
    : dateOverride?.closed === false
      ? true
      : weeklyIsOpen
  if (!isOpen) return []

  const opensAt = dateOverride?.openingTime || weeklyHours?.openingTime || configuration.opensAt
  const closesAt = dateOverride?.closingTime || weeklyHours?.closingTime || configuration.closesAt
  const openInstant = localDateTimeToDate(date, opensAt, timezone).getTime()
  const closeInstant = localDateTimeToDate(date, closesAt, timezone).getTime()
  if (closeInstant <= openInstant) return []
  const blockedPeriods = (dateOverride?.blockedPeriods ?? []).map((period) => ({
    start: localDateTimeToDate(date, period.startTime, timezone).getTime(),
    end: localDateTimeToDate(date, period.endTime, timezone).getTime(),
  }))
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
    const overlapsBlockedPeriod = blockedPeriods.some((period) => start < period.end && end > period.start)
    if (!overlapsBooking && !overlapsBlockedPeriod) {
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
  const [schedule, dateOverride, existingBookings] = await Promise.all([
    getStudioSchedule(),
    StudioDateOverrideModel.findOne({ date }).exec(),
    BookingModel.find(getOccupiedBookingsFilter(date, excludeBookingId))
      .select('appointment.startTime appointment.endTime'),
  ])
  const effectiveConfiguration: SlotConfiguration = {
    ...configuration,
    durationMinutes: schedule.appointmentDurationMinutes,
    opensAt: schedule.defaultOpeningTime,
    closesAt: schedule.defaultClosingTime,
    workingDays: schedule.weeklyHours.filter((hours) => hours.isOpen).map((hours) => hours.dayOfWeek),
    weeklyHours: schedule.weeklyHours,
  }
  return generateAvailableSlots(date, effectiveConfiguration, existingBookings, Date.now(), dateOverride ?? undefined)
}

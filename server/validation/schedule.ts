import { ApiError } from '../errors.js'
import { isValidDateOnly } from '../utils/date.js'

export interface WeeklyHoursInput {
  dayOfWeek: number
  isOpen: boolean
  openingTime: string
  closingTime: string
}

export interface StudioScheduleInput {
  appointmentDurationMinutes: number
  defaultOpeningTime: string
  defaultClosingTime: string
  weeklyHours: WeeklyHoursInput[]
}

export interface DateOverrideInput {
  closed: boolean | null
  openingTime?: string
  closingTime?: string
}

export interface BlockedPeriodInput {
  startTime: string
  endTime: string
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function requireTime(value: unknown, field: string) {
  if (typeof value !== 'string' || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)) {
    throw new ApiError(400, 'INVALID_SCHEDULE', `Please provide a valid ${field} time in HH:MM format.`)
  }
  return value
}

function requireTimeRange(openingTime: string, closingTime: string, field: string) {
  if (closingTime <= openingTime) {
    throw new ApiError(400, 'INVALID_SCHEDULE', `${field} closing time must be after its opening time.`)
  }
}

export function parseStudioSchedule(value: unknown): StudioScheduleInput {
  if (!isRecord(value) || !Array.isArray(value.weeklyHours) || value.weeklyHours.length !== 7) {
    throw new ApiError(400, 'INVALID_SCHEDULE', 'Provide hours for all seven days of the week.')
  }
  const appointmentDurationMinutes = value.appointmentDurationMinutes
  if (
    typeof appointmentDurationMinutes !== 'number' ||
    !Number.isInteger(appointmentDurationMinutes) ||
    appointmentDurationMinutes < 15 ||
    appointmentDurationMinutes > 720
  ) {
    throw new ApiError(400, 'INVALID_SCHEDULE', 'Appointment duration must be a whole number from 15 to 720 minutes.')
  }

  const defaultOpeningTime = requireTime(value.defaultOpeningTime, 'default opening')
  const defaultClosingTime = requireTime(value.defaultClosingTime, 'default closing')
  requireTimeRange(defaultOpeningTime, defaultClosingTime, 'Default')

  const seenDays = new Set<number>()
  const weeklyHours = value.weeklyHours.map((valueForDay) => {
    if (
      !isRecord(valueForDay) ||
      typeof valueForDay.dayOfWeek !== 'number' ||
      !Number.isInteger(valueForDay.dayOfWeek) ||
      valueForDay.dayOfWeek < 0 ||
      valueForDay.dayOfWeek > 6 ||
      typeof valueForDay.isOpen !== 'boolean'
    ) {
      throw new ApiError(400, 'INVALID_SCHEDULE', 'Please provide valid weekly opening hours.')
    }
    if (seenDays.has(valueForDay.dayOfWeek)) {
      throw new ApiError(400, 'INVALID_SCHEDULE', 'Each weekday must be configured once.')
    }
    seenDays.add(valueForDay.dayOfWeek)
    const openingTime = requireTime(valueForDay.openingTime, 'opening')
    const closingTime = requireTime(valueForDay.closingTime, 'closing')
    requireTimeRange(openingTime, closingTime, 'Daily')
    return {
      dayOfWeek: valueForDay.dayOfWeek,
      isOpen: valueForDay.isOpen,
      openingTime,
      closingTime,
    }
  })

  return {
    appointmentDurationMinutes,
    defaultOpeningTime,
    defaultClosingTime,
    weeklyHours: weeklyHours.sort((first, second) => first.dayOfWeek - second.dayOfWeek),
  }
}

export function parseDateOverride(value: unknown): DateOverrideInput {
  if (!isRecord(value) || (value.closed !== true && value.closed !== false && value.closed !== null)) {
    throw new ApiError(400, 'INVALID_DATE_OVERRIDE', 'Choose whether this date is open, closed, or follows the weekly schedule.')
  }

  const hasOpeningTime = value.openingTime !== undefined && value.openingTime !== null && value.openingTime !== ''
  const hasClosingTime = value.closingTime !== undefined && value.closingTime !== null && value.closingTime !== ''
  if (hasOpeningTime !== hasClosingTime) {
    throw new ApiError(400, 'INVALID_DATE_OVERRIDE', 'Set both opening and closing times for a date-specific schedule.')
  }
  if (!hasOpeningTime) return { closed: value.closed }

  const openingTime = requireTime(value.openingTime, 'date opening')
  const closingTime = requireTime(value.closingTime, 'date closing')
  requireTimeRange(openingTime, closingTime, 'Date-specific')
  return { closed: value.closed, openingTime, closingTime }
}

export function parseBlockedPeriod(value: unknown): BlockedPeriodInput {
  if (!isRecord(value)) {
    throw new ApiError(400, 'INVALID_BLOCKED_PERIOD', 'Provide a start and end time for the blocked period.')
  }
  const startTime = requireTime(value.startTime, 'blocked period start')
  const endTime = requireTime(value.endTime, 'blocked period end')
  requireTimeRange(startTime, endTime, 'Blocked period')
  return { startTime, endTime }
}

export function requireDateOverrideDate(value: string) {
  if (!isValidDateOnly(value)) {
    throw new ApiError(400, 'INVALID_DATE_OVERRIDE', 'Provide a valid date for the schedule override.')
  }
  return value
}

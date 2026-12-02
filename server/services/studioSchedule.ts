import StudioDateOverrideModel from '../models/StudioDateOverride.js'
import StudioScheduleModel from '../models/StudioSchedule.js'

export const DEFAULT_STUDIO_SCHEDULE = {
  appointmentDurationMinutes: 120,
  defaultOpeningTime: '07:00',
  defaultClosingTime: '19:00',
  weeklyHours: [
    { dayOfWeek: 0, isOpen: false, openingTime: '07:00', closingTime: '19:00' },
    { dayOfWeek: 1, isOpen: true, openingTime: '07:00', closingTime: '19:00' },
    { dayOfWeek: 2, isOpen: true, openingTime: '07:00', closingTime: '19:00' },
    { dayOfWeek: 3, isOpen: true, openingTime: '07:00', closingTime: '19:00' },
    { dayOfWeek: 4, isOpen: true, openingTime: '07:00', closingTime: '19:00' },
    { dayOfWeek: 5, isOpen: true, openingTime: '07:00', closingTime: '19:00' },
    { dayOfWeek: 6, isOpen: true, openingTime: '07:00', closingTime: '19:00' },
  ],
} as const

function isDuplicateKeyError(error: unknown): error is { code: number } {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 11000
}

export async function getStudioSchedule() {
  const defaults = {
    key: 'studio',
    ...DEFAULT_STUDIO_SCHEDULE,
  }
  try {
    const document = await StudioScheduleModel.findOneAndUpdate(
      { key: 'studio' },
      { $setOnInsert: defaults },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    ).exec()
    if (!document) throw new Error('Studio schedule could not be loaded.')
    return {
      appointmentDurationMinutes: document.appointmentDurationMinutes,
      defaultOpeningTime: document.defaultOpeningTime,
      defaultClosingTime: document.defaultClosingTime,
      weeklyHours: document.weeklyHours.map((hours) => ({
        dayOfWeek: hours.dayOfWeek,
        isOpen: hours.isOpen,
        openingTime: hours.openingTime,
        closingTime: hours.closingTime,
      })),
    }
  } catch (error) {
    if (!isDuplicateKeyError(error)) throw error
    const document = await StudioScheduleModel.findOne({ key: 'studio' }).exec()
    if (!document) throw error
    return {
      appointmentDurationMinutes: document.appointmentDurationMinutes,
      defaultOpeningTime: document.defaultOpeningTime,
      defaultClosingTime: document.defaultClosingTime,
      weeklyHours: document.weeklyHours.map((hours) => ({
        dayOfWeek: hours.dayOfWeek,
        isOpen: hours.isOpen,
        openingTime: hours.openingTime,
        closingTime: hours.closingTime,
      })),
    }
  }
}

export async function getStudioDateOverride(date: string) {
  return StudioDateOverrideModel.findOne({ date }).exec()
}

export function getDefaultStudioSchedule() {
  return {
    ...DEFAULT_STUDIO_SCHEDULE,
    weeklyHours: DEFAULT_STUDIO_SCHEDULE.weeklyHours.map((hours) => ({ ...hours })),
  }
}

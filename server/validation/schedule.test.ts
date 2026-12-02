import assert from 'node:assert/strict'
import test from 'node:test'
import { ApiError } from '../errors.js'
import { DEFAULT_STUDIO_SCHEDULE } from '../services/studioSchedule.js'
import {
  parseBlockedPeriod,
  parseDateOverride,
  parseStudioSchedule,
} from './schedule.js'

test('validates the default 120-minute weekly studio schedule', () => {
  const parsed = parseStudioSchedule(DEFAULT_STUDIO_SCHEDULE)

  assert.equal(parsed.appointmentDurationMinutes, 120)
  assert.equal(parsed.defaultOpeningTime, '07:00')
  assert.equal(parsed.defaultClosingTime, '19:00')
  assert.equal(parsed.weeklyHours.length, 7)
  assert.equal(parsed.weeklyHours[0].isOpen, false)
  assert.equal(parsed.weeklyHours[1].isOpen, true)
})

test('rejects invalid durations and closing times that do not follow opening times', () => {
  for (const overrides of [
    { appointmentDurationMinutes: 0 },
    { defaultClosingTime: '07:00' },
    {
      weeklyHours: DEFAULT_STUDIO_SCHEDULE.weeklyHours.map((hours, index) =>
        index === 1 ? { ...hours, closingTime: '06:00' } : hours,
      ),
    },
  ]) {
    assert.throws(
      () => parseStudioSchedule({ ...DEFAULT_STUDIO_SCHEDULE, ...overrides }),
      (error: unknown) => error instanceof ApiError && error.code === 'INVALID_SCHEDULE',
    )
  }
})

test('validates date overrides and blocked time ranges', () => {
  assert.deepEqual(parseDateOverride({ closed: true }), { closed: true })
  assert.deepEqual(parseDateOverride({ closed: false, openingTime: '09:00', closingTime: '17:00' }), {
    closed: false,
    openingTime: '09:00',
    closingTime: '17:00',
  })
  assert.deepEqual(parseBlockedPeriod({ startTime: '13:00', endTime: '17:00' }), {
    startTime: '13:00',
    endTime: '17:00',
  })
  assert.throws(
    () => parseDateOverride({ closed: false, openingTime: '09:00' }),
    (error: unknown) => error instanceof ApiError && error.code === 'INVALID_DATE_OVERRIDE',
  )
  assert.throws(
    () => parseBlockedPeriod({ startTime: '17:00', endTime: '13:00' }),
    (error: unknown) => error instanceof ApiError && error.code === 'INVALID_SCHEDULE',
  )
})

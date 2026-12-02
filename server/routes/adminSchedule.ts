import { Router } from 'express'
import { getAvailabilityConfiguration } from '../config/environment.js'
import { connectToDatabase } from '../db.js'
import { ApiError } from '../errors.js'
import StudioDateOverrideModel, { type StudioDateOverrideDocument } from '../models/StudioDateOverride.js'
import StudioScheduleModel from '../models/StudioSchedule.js'
import { getStudioSchedule } from '../services/studioSchedule.js'
import {
  parseBlockedPeriod,
  parseDateOverride,
  parseStudioSchedule,
  requireDateOverrideDate,
} from '../validation/schedule.js'

const router = Router()

function toPublicOverride(document: StudioDateOverrideDocument) {
  return {
    date: document.date,
    closed: document.closed ?? null,
    openingTime: document.openingTime ?? null,
    closingTime: document.closingTime ?? null,
    blockedPeriods: document.blockedPeriods.map((period) => ({
      id: String(period._id),
      startTime: period.startTime,
      endTime: period.endTime,
    })),
  }
}

router.get('/', async (_request, response, next) => {
  try {
    await connectToDatabase()
    const [schedule, overrides] = await Promise.all([
      getStudioSchedule(),
      StudioDateOverrideModel.find({}).sort({ date: 1 }).exec(),
    ])
    response.setHeader('Cache-Control', 'no-store')
    response.json({
      timezone: getAvailabilityConfiguration().timezone,
      schedule,
      overrides: overrides.map(toPublicOverride),
    })
  } catch (error) {
    next(error)
  }
})

router.put('/settings', async (request, response, next) => {
  try {
    const schedule = parseStudioSchedule(request.body)
    await connectToDatabase()
    const updated = await StudioScheduleModel.findOneAndUpdate(
      { key: 'studio' },
      { $set: schedule, $setOnInsert: { key: 'studio' } },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
    ).exec()
    if (!updated) throw new Error('Studio schedule could not be saved.')
    response.json({
      schedule: {
        appointmentDurationMinutes: updated.appointmentDurationMinutes,
        defaultOpeningTime: updated.defaultOpeningTime,
        defaultClosingTime: updated.defaultClosingTime,
        weeklyHours: updated.weeklyHours,
      },
    })
  } catch (error) {
    next(error)
  }
})

router.put('/overrides/:date', async (request, response, next) => {
  try {
    const date = requireDateOverrideDate(request.params.date)
    const override = parseDateOverride(request.body)
    await connectToDatabase()
    const update: Record<string, unknown> = {
      $set: { closed: override.closed },
      $setOnInsert: { date },
    }
    if (override.openingTime && override.closingTime) {
      update.$set = {
        ...(update.$set as Record<string, unknown>),
        openingTime: override.openingTime,
        closingTime: override.closingTime,
      }
    } else {
      update.$unset = { openingTime: 1, closingTime: 1 }
    }
    const saved = await StudioDateOverrideModel.findOneAndUpdate({ date }, update, {
      new: true,
      upsert: true,
      runValidators: true,
      setDefaultsOnInsert: true,
    }).exec()
    if (!saved) throw new Error('Date override could not be saved.')
    response.json({ override: toPublicOverride(saved) })
  } catch (error) {
    next(error)
  }
})

router.delete('/overrides/:date', async (request, response, next) => {
  try {
    const date = requireDateOverrideDate(request.params.date)
    await connectToDatabase()
    const deleted = await StudioDateOverrideModel.findOneAndDelete({ date }).exec()
    if (!deleted) throw new ApiError(404, 'DATE_OVERRIDE_NOT_FOUND', 'No date override exists for that date.')
    response.status(204).end()
  } catch (error) {
    next(error)
  }
})

router.post('/overrides/:date/blocks', async (request, response, next) => {
  try {
    const date = requireDateOverrideDate(request.params.date)
    const blockedPeriod = parseBlockedPeriod(request.body)
    await connectToDatabase()
    const override = await StudioDateOverrideModel.findOneAndUpdate(
      { date },
      { $setOnInsert: { date, closed: null }, $push: { blockedPeriods: blockedPeriod } },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
    ).exec()
    if (!override) throw new Error('Blocked period could not be saved.')
    response.status(201).json({ override: toPublicOverride(override) })
  } catch (error) {
    next(error)
  }
})

router.delete('/overrides/:date/blocks/:blockId', async (request, response, next) => {
  try {
    const date = requireDateOverrideDate(request.params.date)
    const blockId = request.params.blockId
    if (!/^[a-f\d]{24}$/i.test(blockId)) {
      throw new ApiError(400, 'INVALID_BLOCKED_PERIOD', 'The blocked period ID is invalid.')
    }
    await connectToDatabase()
    const updated = await StudioDateOverrideModel.findOneAndUpdate(
      { date, 'blockedPeriods._id': blockId },
      { $pull: { blockedPeriods: { _id: blockId } } },
      { new: true },
    ).exec()
    if (!updated) {
      throw new ApiError(404, 'BLOCKED_PERIOD_NOT_FOUND', 'That blocked period could not be found.')
    }
    response.json({ override: toPublicOverride(updated) })
  } catch (error) {
    next(error)
  }
})

export default router

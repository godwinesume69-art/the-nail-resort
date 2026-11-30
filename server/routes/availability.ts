import { Router } from 'express'
import { connectToDatabase } from '../db.js'
import { getAvailabilityConfiguration } from '../config/environment.js'
import { ApiError } from '../errors.js'
import { getAvailableSlots } from '../services/availability.js'
import { isValidDateOnly } from '../utils/date.js'

const router = Router()

router.get('/', async (request, response, next) => {
  try {
    const date = typeof request.query.date === 'string' ? request.query.date : ''
    if (!isValidDateOnly(date)) throw new ApiError(400, 'INVALID_DATE', 'Provide a valid appointment date.')
    const configuration = getAvailabilityConfiguration()
    await connectToDatabase()
    const slots = await getAvailableSlots(date)
    response.setHeader('Cache-Control', 'no-store')
    response.json({ date, timezone: configuration.timezone, slots })
  } catch (error) {
    next(error)
  }
})

export default router

import { Router } from 'express'
import express from 'express'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import type { BookingStatus } from '../../src/types/booking.js'
import { getAdminConfiguration } from '../config/environment.js'
import { connectToDatabase } from '../db.js'
import { ApiError } from '../errors.js'
import { getAvailableSlots, getSlotKey } from '../services/availability.js'
import { clearAdminCookie, clearAdminLoginAttempts, limitAdminLogin, requireAdmin, setAdminCookie } from '../middleware/adminAuth.js'
import BookingModel from '../models/Booking.js'
import MenuImageModel from '../models/MenuImage.js'
import {
  createPriceMenuItem,
  deletePriceMenuItem,
  listAdminPriceMenu,
  mongoPriceMenuRepository,
  updatePriceMenuItem,
} from '../services/priceMenu.js'
import { verifyBookingId } from '../services/bookingVerification.js'
import { toAdminBooking, toPublicBooking } from '../services/bookingRecords.js'
import { isValidDateOnly } from '../utils/date.js'
import { MENU_IMAGE_CONTENT_TYPES, MENU_IMAGE_MAX_BYTES, validateMenuImage } from '../services/menuImages.js'
import adminScheduleRouter from './adminSchedule.js'
import adminHomepageRouter from './adminHomepage.js'

const router = Router()
const BOOKING_STATUSES: BookingStatus[] = ['pending', 'awaiting_deposit', 'confirmed', 'completed', 'cancelled']
const menuImageBodyParser = express.raw({ type: [...MENU_IMAGE_CONTENT_TYPES], limit: MENU_IMAGE_MAX_BYTES })

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isPayloadTooLarge(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'type' in error && error.type === 'entity.too.large'
}

async function getConfirmableSlotKey(booking: {
  bookingId: string
  appointment: { date: string; startTime: Date; endTime: Date }
}) {
  const start = booking.appointment.startTime.toISOString()
  const end = booking.appointment.endTime.toISOString()
  const slots = await getAvailableSlots(booking.appointment.date, booking.bookingId)
  const slot = slots.find((availableSlot) => availableSlot.start === start && availableSlot.end === end)
  if (!slot) {
    throw new ApiError(409, 'SLOT_UNAVAILABLE', 'That appointment time is no longer available. Choose another time.')
  }
  return getSlotKey(booking.appointment.date, slot.start)
}

function requireLoginCredentials(value: unknown) {
  if (!isRecord(value) || typeof value.email !== 'string' || typeof value.password !== 'string') {
    throw new ApiError(400, 'INVALID_CREDENTIALS', 'Enter your email and password.')
  }
  const email = value.email.trim().toLowerCase()
  const password = value.password
  if (email.length > 254 || password.length < 1 || password.length > 256) {
    throw new ApiError(400, 'INVALID_CREDENTIALS', 'Enter your email and password.')
  }
  return { email, password }
}

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

router.post('/login', limitAdminLogin, async (request, response, next) => {
  try {
    const { email, password } = requireLoginCredentials(request.body)
    const configuration = getAdminConfiguration()
    const passwordMatches = await bcrypt.compare(password, configuration.passwordHash)
    if (!passwordMatches || email !== configuration.email) {
      response.status(401).json({ error: 'INVALID_CREDENTIALS', message: 'Email or password is incorrect.' })
      return
    }

    clearAdminLoginAttempts(request)
    const token = jwt.sign(
      { role: 'admin' },
      configuration.jwtSecret,
      {
        algorithm: 'HS256',
        subject: configuration.email,
        issuer: 'the-nail-sort-api',
        audience: 'the-nail-sort-admin',
        expiresIn: '8h',
      },
    )
    setAdminCookie(response, token)
    response.json({ admin: { email: configuration.email } })
  } catch (error) {
    next(error)
  }
})

router.post('/logout', (_request, response) => {
  clearAdminCookie(response)
  response.json({ success: true })
})

router.get('/session', requireAdmin, (_request, response, next) => {
  try {
    const configuration = getAdminConfiguration()
    response.json({ admin: { email: configuration.email } })
  } catch (error) {
    next(error)
  }
})

router.use(requireAdmin)
router.use('/schedule', adminScheduleRouter)
router.use('/homepage', adminHomepageRouter)

router.get('/menu', async (_request, response, next) => {
  try {
    await connectToDatabase()
    response.json({ items: await listAdminPriceMenu(mongoPriceMenuRepository) })
  } catch (error) {
    next(error)
  }
})

router.post('/menu/images', (request, response, next) => {
  menuImageBodyParser(request, response, (error) => {
    if (isPayloadTooLarge(error)) {
      next(new ApiError(413, 'IMAGE_TOO_LARGE', 'Choose an image up to 4 MB.'))
      return
    }
    next(error)
  })
}, async (request, response, next) => {
  try {
    if (!Buffer.isBuffer(request.body)) {
      throw new ApiError(415, 'UNSUPPORTED_IMAGE_TYPE', 'Upload a JPEG, PNG, WebP, or GIF image.')
    }
    const contentType = validateMenuImage(request.get('content-type'), request.body)
    await connectToDatabase()
    const image = await MenuImageModel.create({ contentType, data: request.body })
    response.status(201).json({ image: `/api/menu/images/${image.id}` })
  } catch (error) {
    next(error)
  }
})

router.post('/menu', async (request, response, next) => {
  try {
    await connectToDatabase()
    response.status(201).json({ item: await createPriceMenuItem(request.body, mongoPriceMenuRepository) })
  } catch (error) {
    next(error)
  }
})

router.patch('/menu/:id', async (request, response, next) => {
  try {
    const id = request.params.id
    if (!/^[a-f\d]{24}$/i.test(id)) {
      throw new ApiError(400, 'INVALID_MENU_ITEM_ID', 'The price-menu item ID is invalid.')
    }
    await connectToDatabase()
    const updated = await updatePriceMenuItem(id, request.body, mongoPriceMenuRepository)
    if (!updated) throw new ApiError(404, 'MENU_ITEM_NOT_FOUND', 'That price-menu item could not be found.')
    response.json({ item: updated })
  } catch (error) {
    next(error)
  }
})

router.delete('/menu/:id', async (request, response, next) => {
  try {
    const id = request.params.id
    if (!/^[a-f\d]{24}$/i.test(id)) {
      throw new ApiError(400, 'INVALID_MENU_ITEM_ID', 'The price-menu item ID is invalid.')
    }
    await connectToDatabase()
    const deleted = await deletePriceMenuItem(id, mongoPriceMenuRepository)
    if (!deleted) throw new ApiError(404, 'MENU_ITEM_NOT_FOUND', 'That price-menu item could not be found.')
    response.status(204).end()
  } catch (error) {
    next(error)
  }
})

router.get('/bookings', async (request, response, next) => {
  try {
    await connectToDatabase()
    const filter: Record<string, unknown> = {}
    const status = typeof request.query.status === 'string' ? request.query.status : ''
    const date = typeof request.query.date === 'string' ? request.query.date : ''
    const search = typeof request.query.search === 'string' ? request.query.search.trim().slice(0, 100) : ''

    if (status && status !== 'all') {
      if (!BOOKING_STATUSES.includes(status as BookingStatus)) {
        throw new ApiError(400, 'INVALID_FILTER', 'Choose a valid booking status.')
      }
      filter.bookingStatus = status
    }
    if (date) {
      if (!isValidDateOnly(date)) throw new ApiError(400, 'INVALID_FILTER', 'Choose a valid appointment date.')
      filter['appointment.date'] = date
    }
    if (search) {
      const searchPattern = new RegExp(escapeRegex(search), 'i')
      filter.$or = [
        { bookingId: searchPattern },
        { 'customer.name': searchPattern },
        { 'customer.phone': searchPattern },
        { 'customer.email': searchPattern },
      ]
    }

    const [documents, total, pending, awaitingDeposit, confirmed, completed] = await Promise.all([
      BookingModel.find(filter)
        .sort({ 'appointment.date': 1, 'appointment.startTime': 1 })
        .limit(150),
      BookingModel.countDocuments(),
      BookingModel.countDocuments({ bookingStatus: 'pending' }),
      BookingModel.countDocuments({ depositStatus: 'awaiting_confirmation' }),
      BookingModel.countDocuments({ bookingStatus: 'confirmed' }),
      BookingModel.countDocuments({ bookingStatus: 'completed' }),
    ])

    response.setHeader('Cache-Control', 'no-store')
    response.json({
      bookings: documents.map(toAdminBooking),
      stats: { total, pending, awaitingDeposit, confirmed, completed },
    })
  } catch (error) {
    next(error)
  }
})

router.get('/bookings/:bookingId', async (request, response, next) => {
  try {
    await connectToDatabase()
    const bookingId = request.params.bookingId
    const booking = await verifyBookingId(bookingId, async (id) => {
      const document = await BookingModel.findOne({ bookingId: id })
      return document ? toAdminBooking(document) : null
    })
    if (!booking) throw new ApiError(404, 'BOOKING_NOT_FOUND', 'That booking could not be found.')
    response.setHeader('Cache-Control', 'no-store')
    response.json({ booking })
  } catch (error) {
    next(error)
  }
})

router.delete('/bookings/:bookingId', async (request, response, next) => {
  try {
    await connectToDatabase()
    const bookingId = request.params.bookingId
    const deleted = await BookingModel.findOneAndDelete({
      bookingId,
      bookingStatus: 'completed',
    }).exec()
    if (!deleted) throw new ApiError(404, 'BOOKING_NOT_FOUND', 'That completed booking could not be found.')
    response.status(204).end()
  } catch (error) {
    next(error)
  }
})

router.patch('/bookings/:bookingId/status', async (request, response, next) => {
  try {
    if (!isRecord(request.body) || typeof request.body.action !== 'string') {
      throw new ApiError(400, 'INVALID_ACTION', 'Choose an available booking action.')
    }
    const action = request.body.action
    if (!['confirm_deposit', 'confirm_booking', 'mark_completed', 'cancel'].includes(action)) {
      throw new ApiError(400, 'INVALID_ACTION', 'Choose an available booking action.')
    }

    await connectToDatabase()
    const bookingId = request.params.bookingId
    const existing = await BookingModel.findOne({ bookingId })
    if (!existing) throw new ApiError(404, 'BOOKING_NOT_FOUND', 'That booking could not be found.')

    let filter: Record<string, unknown> = { _id: existing._id }
    let update: Record<string, unknown>
    if (action === 'confirm_deposit') {
      if (
        existing.deposit <= 0 ||
        existing.depositStatus !== 'awaiting_confirmation' ||
        existing.bookingStatus === 'cancelled' ||
        existing.bookingStatus === 'completed'
      ) {
        throw new ApiError(409, 'INVALID_BOOKING_TRANSITION', 'This deposit cannot be confirmed in its current state.')
      }
      const slotKey = await getConfirmableSlotKey(existing)
      filter = { ...filter, depositStatus: 'awaiting_confirmation', bookingStatus: existing.bookingStatus }
      update = { $set: { depositStatus: 'confirmed', 'appointment.slotKey': slotKey } }
    } else if (action === 'confirm_booking') {
      if (
        !['pending', 'awaiting_deposit'].includes(existing.bookingStatus) ||
        (existing.deposit > 0 && existing.depositStatus !== 'confirmed')
      ) {
        throw new ApiError(409, 'INVALID_BOOKING_TRANSITION', 'Confirm the deposit first, or check the booking status.')
      }
      const slotKey = await getConfirmableSlotKey(existing)
      filter = { ...filter, bookingStatus: existing.bookingStatus, depositStatus: existing.depositStatus }
      update = { $set: { bookingStatus: 'confirmed', 'appointment.slotKey': slotKey } }
    } else if (action === 'mark_completed') {
      if (existing.bookingStatus !== 'confirmed') {
        throw new ApiError(409, 'INVALID_BOOKING_TRANSITION', 'Only confirmed appointments can be marked completed.')
      }
      filter = { ...filter, bookingStatus: 'confirmed' }
      update = {
        $set: { bookingStatus: 'completed' },
        $unset: { 'appointment.slotKey': 1 },
      }
    } else {
      if (['cancelled', 'completed'].includes(existing.bookingStatus)) {
        throw new ApiError(409, 'INVALID_BOOKING_TRANSITION', 'This booking can no longer be cancelled.')
      }
      filter = { ...filter, bookingStatus: existing.bookingStatus }
      update = {
        $set: { bookingStatus: 'cancelled' },
        $unset: { 'appointment.slotKey': 1 },
      }
    }

    const updated = await BookingModel.findOneAndUpdate(filter, update, { new: true })
    if (!updated) {
      throw new ApiError(409, 'BOOKING_STATE_CHANGED', 'The booking changed. Refresh and try again.')
    }
    response.json({ booking: toAdminBooking(updated) })
  } catch (error) {
    next(error)
  }
})

export default router

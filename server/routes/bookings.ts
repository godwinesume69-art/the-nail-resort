import { Router } from 'express'
import type { HydratedDocument } from 'mongoose'
import type { CreateBookingRequest } from '../../src/types/booking.js'
import { getAvailabilityConfiguration } from '../config/environment.js'
import { connectToDatabase } from '../db.js'
import { ApiError } from '../errors.js'
import BookingModel, { type BookingDocument } from '../models/Booking.js'
import PriceMenuItemModel from '../models/PriceMenuItem.js'
import { getAvailableSlots, getSlotKey } from '../services/availability.js'
import { calculateBookingPricing } from '../services/bookingPricing.js'
import { toPriceMenuPricingItem } from '../services/priceMenu.js'
import { toPublicBooking } from '../services/bookingRecords.js'
import { parseCreateBookingRequest } from '../validation/bookings.js'

const router = Router()

function isSameBookingRequest(
  existing: HydratedDocument<BookingDocument> | null,
  request: CreateBookingRequest,
) {
  if (!existing) return false
  const sameMenuItem = existing.menuItemId
    ? existing.menuItemId === request.menuItemId
    : !request.menuItemId &&
      existing.serviceId === request.serviceId &&
      (existing.lengthId ?? undefined) === request.lengthId
  return (
    sameMenuItem &&
    existing.customer.name === request.customer.name &&
    existing.customer.phone === request.customer.phone &&
    existing.customer.email === request.customer.email &&
    existing.appointment.date === request.appointment.date &&
    existing.appointment.startTime.getTime() === Date.parse(request.appointment.startTime) &&
    existing.appointment.endTime.getTime() === Date.parse(request.appointment.endTime) &&
    existing.appointment.timezone === request.appointment.timezone &&
    existing.depositChoice === request.depositChoice &&
    existing.refill === request.refill &&
    JSON.stringify(existing.designIds) === JSON.stringify(request.addOns.designIds) &&
    existing.flowerFingers === request.addOns.flowerFingers &&
    existing.accessoryFingers === request.addOns.accessoryFingers &&
    existing.total === request.total &&
    existing.deposit === request.deposit &&
    existing.balance === request.balance &&
    (request.depositChoice === 'deposit'
      ? ['awaiting_confirmation', 'confirmed'].includes(existing.depositStatus)
      : existing.depositStatus === 'not_paid')
  )
}

function isDuplicateKeyError(error: unknown): error is { code: number } {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 11000
}

router.post('/', async (request, response, next) => {
  try {
    const bookingRequest = parseCreateBookingRequest(request.body)
    const configuration = getAvailabilityConfiguration()
    if (bookingRequest.appointment.timezone !== configuration.timezone) {
      throw new ApiError(400, 'TIMEZONE_MISMATCH', 'The appointment timezone changed. Refresh availability and try again.')
    }

    await connectToDatabase()
    const existing = await BookingModel.findOne({ bookingId: bookingRequest.bookingId })
    if (existing) {
    if (!isSameBookingRequest(existing, bookingRequest)) {
        throw new ApiError(409, 'BOOKING_ID_EXISTS', 'This Booking ID has already been used for a different request.')
      }
      const booking = toPublicBooking(existing)
      response.status(200).json({
        booking,
      })
      return
    }

    if (!bookingRequest.menuItemId) {
      throw new ApiError(400, 'INVALID_MENU_ITEM', 'Select a service from the current studio menu.')
    }
    const selectedMenuItem = await PriceMenuItemModel.findOne({
      _id: bookingRequest.menuItemId,
      published: true,
    })
    if (!selectedMenuItem) {
      throw new ApiError(400, 'INVALID_MENU_ITEM', 'That service is no longer available. Refresh the menu and try again.')
    }
    const pricing = calculateBookingPricing(bookingRequest, toPriceMenuPricingItem(selectedMenuItem))

    const availableSlots = await getAvailableSlots(bookingRequest.appointment.date)
    const selectedSlot = availableSlots.find((slot) =>
      slot.start === new Date(bookingRequest.appointment.startTime).toISOString() &&
      slot.end === new Date(bookingRequest.appointment.endTime).toISOString(),
    )
    if (!selectedSlot) {
      throw new ApiError(409, 'SLOT_UNAVAILABLE', 'That appointment time is no longer available. Choose another time.')
    }

    try {
      const booking = await BookingModel.create({
        bookingId: bookingRequest.bookingId,
        depositChoice: bookingRequest.depositChoice,
        customer: bookingRequest.customer,
        appointment: {
          date: bookingRequest.appointment.date,
          startTime: new Date(selectedSlot.start),
          endTime: new Date(selectedSlot.end),
          timezone: configuration.timezone,
        },
        serviceId: pricing.serviceId,
        menuItemId: pricing.menuItemId,
        service: pricing.service,
        lengthId: pricing.lengthId,
        length: pricing.length,
        refill: bookingRequest.refill,
        designIds: bookingRequest.addOns.designIds,
        flowerFingers: bookingRequest.addOns.flowerFingers,
        accessoryFingers: bookingRequest.addOns.accessoryFingers,
        addOns: pricing.addOns,
        total: pricing.total,
        deposit: pricing.deposit,
        depositStatus: pricing.depositStatus,
        balance: pricing.balance,
        bookingStatus: pricing.bookingStatus,
      })

      response.status(201).json({
        booking: toPublicBooking(booking),
      })
    } catch (error) {
      if (!isDuplicateKeyError(error)) throw error
      const duplicate = await BookingModel.findOne({ bookingId: bookingRequest.bookingId })
      if (duplicate && isSameBookingRequest(duplicate, bookingRequest)) {
        const duplicateRecord = toPublicBooking(duplicate)
        response.status(200).json({
          booking: duplicateRecord,
        })
        return
      }
      throw new ApiError(409, 'SLOT_UNAVAILABLE', 'That appointment time is no longer available. Choose another time.')
    }
  } catch (error) {
    next(error)
  }
})

export default router

import type { CreateBookingRequest } from '../../src/types/booking.js'
import { ApiError } from '../errors.js'
import { isValidDateOnly } from '../utils/date.js'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function requireText(value: unknown, field: string, maximumLength: number) {
  if (typeof value !== 'string' || value.trim().length === 0 || value.trim().length > maximumLength) {
    throw new ApiError(400, 'INVALID_BOOKING_DATA', `Please check the ${field} field.`)
  }
  return value.trim()
}

function requireNonNegativeInteger(value: unknown, field: string, maximum: number) {
  if (!Number.isSafeInteger(value) || typeof value !== 'number' || value < 0 || value > maximum) {
    throw new ApiError(400, 'INVALID_BOOKING_DATA', `Please check the ${field} field.`)
  }
  return value
}

export function parseCreateBookingRequest(value: unknown): CreateBookingRequest {
  if (!isRecord(value) || !isRecord(value.customer) || !isRecord(value.appointment) || !isRecord(value.addOns)) {
    throw new ApiError(400, 'INVALID_BOOKING_DATA', 'The booking details are incomplete.')
  }

  const bookingId = requireText(value.bookingId, 'Booking ID', 32)
  if (!/^TNS-\d{6}-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{8}$/.test(bookingId)) {
    throw new ApiError(400, 'INVALID_BOOKING_ID', 'The Booking ID is invalid. Please try submitting again.')
  }

  const customer = {
    name: requireText(value.customer.name, 'name', 120),
    phone: requireText(value.customer.phone, 'phone', 40),
    email: requireText(value.customer.email, 'email', 254).toLowerCase(),
  }
  if (!/^[+()\d\s-]{7,40}$/.test(customer.phone) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email)) {
    throw new ApiError(400, 'INVALID_CUSTOMER_DETAILS', 'Please provide a valid phone number and email address.')
  }

  const date = requireText(value.appointment.date, 'appointment date', 10)
  if (!isValidDateOnly(date)) {
    throw new ApiError(400, 'INVALID_APPOINTMENT_DATE', 'Choose a valid appointment date.')
  }

  const startTime = requireText(value.appointment.startTime, 'appointment time', 40)
  const endTime = requireText(value.appointment.endTime, 'appointment end time', 40)
  if (!Number.isFinite(Date.parse(startTime)) || !Number.isFinite(Date.parse(endTime))) {
    throw new ApiError(400, 'INVALID_APPOINTMENT_TIME', 'Choose a valid available appointment time.')
  }
  const timezone = requireText(value.appointment.timezone, 'timezone', 100)

  const serviceId = requireText(value.serviceId, 'service', 100)
  const menuItemId = value.menuItemId === undefined || value.menuItemId === null
    ? undefined
    : requireText(value.menuItemId, 'menu item', 24).toLowerCase()
  if (menuItemId && !/^[a-f\d]{24}$/i.test(menuItemId)) {
    throw new ApiError(400, 'INVALID_MENU_ITEM', 'Select a valid service from the studio menu.')
  }
  let selectedServices: CreateBookingRequest['selectedServices']
  if (value.selectedServices !== undefined) {
    if (!Array.isArray(value.selectedServices) || value.selectedServices.length === 0 || value.selectedServices.length > 30) {
      throw new ApiError(400, 'INVALID_MENU_ITEM', 'Select at least one service from the studio menu.')
    }
    selectedServices = value.selectedServices.map((selectedService) => {
      if (!isRecord(selectedService)) {
        throw new ApiError(400, 'INVALID_MENU_ITEM', 'Select valid services from the studio menu.')
      }
      const selectedId = requireText(selectedService.menuItemId, 'menu item', 24).toLowerCase()
      if (!/^[a-f\d]{24}$/i.test(selectedId)) {
        throw new ApiError(400, 'INVALID_MENU_ITEM', 'Select a valid service from the studio menu.')
      }
      return { menuItemId: selectedId }
    })
    if (new Set(selectedServices.map((item) => item.menuItemId)).size !== selectedServices.length) {
      throw new ApiError(400, 'INVALID_MENU_ITEM', 'A service can only be selected once.')
    }
    if (menuItemId && selectedServices[0].menuItemId !== menuItemId) {
      throw new ApiError(400, 'INVALID_MENU_ITEM', 'The primary service must match the first selected service.')
    }
  }
  if (!menuItemId && !selectedServices?.length) {
    throw new ApiError(400, 'INVALID_MENU_ITEM', 'Select at least one service from the studio menu.')
  }
  const lengthId = value.lengthId === undefined || value.lengthId === null
    ? undefined
    : requireText(value.lengthId, 'length', 100)
  if (typeof value.refill !== 'boolean') {
    throw new ApiError(400, 'INVALID_BOOKING_DATA', 'Please check the refill selection.')
  }

  const designIds = value.addOns.designIds
  if (
    !Array.isArray(designIds) ||
    designIds.length > 12 ||
    !designIds.every((id): id is string => typeof id === 'string' && id.length <= 100) ||
    new Set(designIds).size !== designIds.length
  ) {
    throw new ApiError(400, 'INVALID_ADD_ONS', 'Please check the selected add-ons.')
  }

  const addOns = {
    designIds,
    flowerFingers: requireNonNegativeInteger(value.addOns.flowerFingers, 'textured flower count', 10),
    accessoryFingers: requireNonNegativeInteger(value.addOns.accessoryFingers, 'accessory count', 10),
  }

  if (value.depositChoice !== 'deposit' && value.depositChoice !== 'no_deposit') {
    throw new ApiError(400, 'INVALID_DEPOSIT_CHOICE', 'Choose whether to proceed with or without a deposit.')
  }
  if (value.depositStatus !== 'not_paid' && value.depositStatus !== 'awaiting_confirmation') {
    throw new ApiError(400, 'INVALID_DEPOSIT_STATUS', 'The deposit status is invalid.')
  }

  return {
    bookingId,
    ...(menuItemId ? { menuItemId } : {}),
    ...(selectedServices ? { selectedServices } : {}),
    customer,
    appointment: { date, startTime, endTime, timezone },
    serviceId,
    ...(lengthId ? { lengthId } : {}),
    refill: value.refill,
    addOns,
    depositChoice: value.depositChoice,
    depositStatus: value.depositStatus,
    total: requireNonNegativeInteger(value.total, 'total', 1_000_000),
    deposit: requireNonNegativeInteger(value.deposit, 'deposit', 1_000_000),
    balance: requireNonNegativeInteger(value.balance, 'balance', 1_000_000),
  }
}

import {
  DESIGN_OPTIONS,
  PER_FINGER_ADD_ONS,
  REFILL_DISCOUNT,
  SERVICES,
  getDepositBreakdown,
  getRefillPrice,
  getServicePrice,
} from '../../src/data/services.js'
import type { CreateBookingRequest } from '../../src/types/booking.js'
import { ApiError } from '../errors.js'

export interface BookingPriceMenuItem {
  id: string
  serviceId: string
  lengthId: string | null
  name: string
  length: string
  price: number
  published: boolean
}

export function calculateBookingPricing(
  request: CreateBookingRequest,
  menuItem?: BookingPriceMenuItem,
) {
  let serviceName: string
  let lengthLabel: string
  let servicePrice: number
  let serviceId: string
  let lengthId: string | null

  if (menuItem) {
    if (!menuItem.published || menuItem.id !== request.menuItemId) {
      throw new ApiError(400, 'INVALID_MENU_ITEM', 'Choose an available service from the studio menu.')
    }
    if (request.refill && !menuItem.length) {
      throw new ApiError(400, 'INVALID_REFILL', 'Refills are not available for the selected service.')
    }
    serviceName = menuItem.name
    lengthLabel = menuItem.length || 'Not applicable'
    servicePrice = request.refill ? menuItem.price - REFILL_DISCOUNT : menuItem.price
    serviceId = menuItem.serviceId
    lengthId = menuItem.lengthId
  } else {
    if (request.menuItemId) {
      throw new ApiError(400, 'INVALID_MENU_ITEM', 'Choose an available service from the studio menu.')
    }
    const service = SERVICES.find((item) => item.id === request.serviceId)
    if (!service) throw new ApiError(400, 'INVALID_SERVICE', 'Choose a valid service.')

    lengthLabel = 'Not applicable'
    if (service.lengths) {
      const selectedLength = service.lengths.find((item) => item.id === request.lengthId)
      if (!selectedLength) throw new ApiError(400, 'INVALID_LENGTH', 'Choose a valid service length.')
      lengthLabel = selectedLength.label
    } else if (request.lengthId) {
      throw new ApiError(400, 'INVALID_LENGTH', 'The selected service does not have a length option.')
    }

    if (request.refill && !service.lengths) {
      throw new ApiError(400, 'INVALID_REFILL', 'Refills are not available for the selected service.')
    }
    serviceName = service.label
    servicePrice = request.refill
      ? getRefillPrice(service, request.lengthId)
      : getServicePrice(service, request.lengthId)
    serviceId = service.id
    lengthId = request.lengthId ?? null
  }

  const designAddOns = request.addOns.designIds.map((id) => {
    const design = DESIGN_OPTIONS.find((item) => item.id === id)
    if (!design) throw new ApiError(400, 'INVALID_ADD_ONS', 'One or more selected add-ons are not available.')
    return design
  })

  const flowerOption = PER_FINGER_ADD_ONS.find((item) => item.id === 'texturedFlower')!
  const accessoryOption = PER_FINGER_ADD_ONS.find((item) => item.id === 'accessories')!
  const total =
    servicePrice +
    designAddOns.reduce((sum, item) => sum + item.price, 0) +
    request.addOns.flowerFingers * flowerOption.pricePerFinger +
    request.addOns.accessoryFingers * accessoryOption.pricePerFinger
  const depositBreakdown = getDepositBreakdown(total)
  const deposit = request.depositChoice === 'deposit' ? depositBreakdown.deposit : 0
  const balance = request.depositChoice === 'deposit' ? depositBreakdown.balance : total
  const expectedDepositStatus = request.depositChoice === 'deposit' ? 'awaiting_confirmation' : 'not_paid'

  if (request.depositStatus !== expectedDepositStatus) {
    throw new ApiError(
      400,
      'INVALID_DEPOSIT_STATUS',
      request.depositChoice === 'deposit'
        ? 'Confirm that you have made the transaction before submitting a deposit booking.'
        : 'No-deposit bookings must remain unpaid.',
    )
  }

  if (request.total !== total || request.deposit !== deposit || request.balance !== balance) {
    throw new ApiError(400, 'PRICE_MISMATCH', 'The appointment total has changed. Review the updated price and try again.')
  }

  const addOns = [
    ...(request.refill ? ['Refill'] : []),
    ...designAddOns.map((item) => item.label),
    ...(request.addOns.flowerFingers > 0
      ? [`${flowerOption.label} (${request.addOns.flowerFingers} finger${request.addOns.flowerFingers === 1 ? '' : 's'})`]
      : []),
    ...(request.addOns.accessoryFingers > 0
      ? [`${accessoryOption.label} (${request.addOns.accessoryFingers} finger${request.addOns.accessoryFingers === 1 ? '' : 's'})`]
      : []),
  ]

  return {
    service: serviceName,
    length: lengthLabel,
    serviceId,
    lengthId,
    menuItemId: menuItem?.id ?? null,
    addOns,
    total,
    deposit,
    depositStatus: expectedDepositStatus,
    balance,
    bookingStatus: request.depositChoice === 'deposit' ? 'awaiting_deposit' as const : 'pending' as const,
  }
}

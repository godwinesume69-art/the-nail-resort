import {
  DESIGN_OPTIONS,
  PER_FINGER_ADD_ONS,
  REFILL_DISCOUNT,
  SERVICES,
  getDepositBreakdown,
  getRefillPrice,
  getServicePrice,
} from '../../src/data/services.js'
import type { BookingSelectedService, CreateBookingRequest } from '../../src/types/booking.js'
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
  menuItems?: BookingPriceMenuItem | BookingPriceMenuItem[],
) {
  const selectedIds = request.selectedServices?.map((item) => item.menuItemId) ??
    (request.menuItemId ? [request.menuItemId] : [])
  const suppliedMenuItems = menuItems ? (Array.isArray(menuItems) ? menuItems : [menuItems]) : []
  let selectedServices: BookingSelectedService[]

  if (selectedIds.length > 0) {
    const menuItemsById = new Map(suppliedMenuItems.map((item) => [item.id, item]))
    if (selectedIds.some((id) => !menuItemsById.get(id)?.published)) {
      throw new ApiError(400, 'INVALID_MENU_ITEM', 'Choose available services from the studio menu.')
    }

    selectedServices = selectedIds.map((id) => {
      const item = menuItemsById.get(id)!
      const refillDiscount = request.refill && item.length
        ? Math.min(REFILL_DISCOUNT, item.price)
        : 0
      return {
        menuItemId: item.id,
        serviceId: item.serviceId,
        service: item.name,
        ...(item.lengthId ? { lengthId: item.lengthId } : {}),
        length: item.length || 'Not applicable',
        price: item.price,
        ...(refillDiscount > 0 ? { refillDiscount } : {}),
      }
    })
    if (request.refill && !suppliedMenuItems.some((item) => Boolean(item.length))) {
      throw new ApiError(400, 'INVALID_REFILL', 'Refills are not available for the selected services.')
    }
  } else {
    if (request.menuItemId) {
      throw new ApiError(400, 'INVALID_MENU_ITEM', 'Choose an available service from the studio menu.')
    }
    const service = SERVICES.find((item) => item.id === request.serviceId)
    if (!service) throw new ApiError(400, 'INVALID_SERVICE', 'Choose a valid service.')

    let lengthLabel = 'Not applicable'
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
    const servicePrice = request.refill
      ? getRefillPrice(service, request.lengthId)
      : getServicePrice(service, request.lengthId)
    const basePrice = getServicePrice(service, request.lengthId)
    selectedServices = [{
      menuItemId: null,
      serviceId: service.id,
      service: service.label,
      ...(request.lengthId ? { lengthId: request.lengthId } : {}),
      length: lengthLabel,
      price: basePrice,
      ...(request.refill ? { refillDiscount: basePrice - servicePrice } : {}),
    }]
  }

  const primaryService = selectedServices[0]
  const designAddOns = request.addOns.designIds.map((id) => {
    const design = DESIGN_OPTIONS.find((item) => item.id === id)
    if (!design) throw new ApiError(400, 'INVALID_ADD_ONS', 'One or more selected add-ons are not available.')
    return design
  })

  const flowerOption = PER_FINGER_ADD_ONS.find((item) => item.id === 'texturedFlower')!
  const accessoryOption = PER_FINGER_ADD_ONS.find((item) => item.id === 'accessories')!
  const total =
    selectedServices.reduce((sum, item) => sum + item.price - (item.refillDiscount ?? 0), 0) +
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
    service: primaryService.service,
    length: primaryService.length,
    serviceId: primaryService.serviceId,
    lengthId: primaryService.lengthId ?? null,
    menuItemId: primaryService.menuItemId,
    selectedServices,
    addOns,
    total,
    deposit,
    depositStatus: expectedDepositStatus,
    balance,
    bookingStatus: request.depositChoice === 'deposit' ? 'awaiting_deposit' as const : 'pending' as const,
  }
}

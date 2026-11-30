import assert from 'node:assert/strict'
import test from 'node:test'
import type { CreateBookingRequest } from '../../src/types/booking.js'
import { ApiError } from '../errors.js'
import { calculateBookingPricing } from './bookingPricing.js'

function createRequest(overrides: Partial<CreateBookingRequest> = {}): CreateBookingRequest {
  return {
    bookingId: 'TNS-261128-7Q4K9M2P',
    customer: { name: 'Test Customer', phone: '07000000000', email: 'test@example.com' },
    appointment: {
      date: '2026-12-01',
      startTime: '2026-12-01T08:00:00.000Z',
      endTime: '2026-12-01T09:00:00.000Z',
      timezone: 'Africa/Lagos',
    },
    serviceId: 'gel-x',
    lengthId: 'medium',
    refill: false,
    addOns: { designIds: [], flowerFingers: 0, accessoryFingers: 0 },
    depositChoice: 'deposit',
    depositStatus: 'awaiting_confirmation',
    total: 22_000,
    deposit: 13_200,
    balance: 8_800,
    ...overrides,
  }
}

test('calculates the 60% deposit from the approved Gel X Medium total', () => {
  const pricing = calculateBookingPricing(createRequest())

  assert.equal(pricing.total, 22_000)
  assert.equal(pricing.deposit, 13_200)
  assert.equal(pricing.balance, 8_800)
  assert.equal(pricing.depositStatus, 'awaiting_confirmation')
})

test('uses the published database menu item as authoritative booking pricing', () => {
  const request = createRequest({
    menuItemId: 'catalog-gel-x-medium',
    serviceId: 'legacy-service-id',
    lengthId: 'legacy-length-id',
    total: 22_000,
    deposit: 13_200,
    balance: 8_800,
  })
  const pricing = calculateBookingPricing(request, {
    id: 'catalog-gel-x-medium',
    serviceId: 'gel-x',
    lengthId: 'medium',
    name: 'Medium Gel X',
    length: 'Medium',
    price: 22_000,
    published: true,
  })

  assert.equal(pricing.service, 'Medium Gel X')
  assert.equal(pricing.total, 22_000)
  assert.equal(pricing.deposit, 13_200)
  assert.equal(pricing.balance, 8_800)

  assert.throws(
    () => calculateBookingPricing({ ...request, total: 20_000 }, {
      id: 'catalog-gel-x-medium',
      serviceId: 'gel-x',
      lengthId: 'medium',
      name: 'Medium Gel X',
      length: 'Medium',
      price: 22_000,
      published: true,
    }),
    (error: unknown) => error instanceof ApiError && error.code === 'PRICE_MISMATCH',
  )
})

test('keeps a no-deposit booking unpaid with the full balance due', () => {
  const pricing = calculateBookingPricing(createRequest({
    depositChoice: 'no_deposit',
    depositStatus: 'not_paid',
    deposit: 0,
    balance: 22_000,
  }))

  assert.equal(pricing.deposit, 0)
  assert.equal(pricing.balance, 22_000)
  assert.equal(pricing.depositStatus, 'not_paid')
})

test('rejects a client-submitted total that differs from the service catalog', () => {
  assert.throws(
    () => calculateBookingPricing(createRequest({ total: 20_000 })),
    (error: unknown) => error instanceof ApiError && error.code === 'PRICE_MISMATCH',
  )
})

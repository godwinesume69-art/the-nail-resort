import assert from 'node:assert/strict'
import test from 'node:test'
import { ApiError } from '../errors.js'
import { parseCreateBookingRequest } from './bookings.js'

const validPayload = {
  bookingId: 'TNS-261128-7Q4K9M2P',
  customer: { name: 'Test Customer', phone: '07000000000', email: 'test@example.com' },
  appointment: {
    date: '2026-12-01',
    startTime: '2026-12-01T08:00:00.000Z',
    endTime: '2026-12-01T09:00:00.000Z',
    timezone: 'Africa/Lagos',
  },
  menuItemId: '0123456789abcdef01234567',
  serviceId: 'gel-x',
  lengthId: 'medium',
  refill: false,
  addOns: { designIds: [], flowerFingers: 0, accessoryFingers: 0 },
  depositChoice: 'deposit',
  depositStatus: 'awaiting_confirmation',
  total: 22_000,
  deposit: 13_200,
  balance: 8_800,
}

test('rejects impossible calendar dates as client errors without throwing a date exception', () => {
  for (const date of ['2026-99-99', '2026-02-31']) {
    assert.throws(
      () => parseCreateBookingRequest({
        ...validPayload,
        appointment: { ...validPayload.appointment, date },
      }),
      (error: unknown) => error instanceof ApiError && error.status === 400,
    )
  }
})

test('preserves legacy single-service booking requests', () => {
  const parsed = parseCreateBookingRequest(validPayload)
  assert.equal(parsed.menuItemId, validPayload.menuItemId)
  assert.equal(parsed.selectedServices, undefined)

  assert.throws(
    () => parseCreateBookingRequest({ ...validPayload, menuItemId: undefined }),
    (error: unknown) => error instanceof ApiError && error.code === 'INVALID_MENU_ITEM',
  )
})

test('accepts multiple services while validating unique menu item IDs', () => {
  const parsed = parseCreateBookingRequest({
    ...validPayload,
    selectedServices: [
      { menuItemId: validPayload.menuItemId },
      { menuItemId: 'abcdef0123456789abcdef01' },
    ],
  })

  assert.deepEqual(parsed.selectedServices, [
    { menuItemId: validPayload.menuItemId },
    { menuItemId: 'abcdef0123456789abcdef01' },
  ])
  for (const selectedServices of [
    [],
    [{ menuItemId: validPayload.menuItemId }, { menuItemId: validPayload.menuItemId }],
  ]) {
    assert.throws(
      () => parseCreateBookingRequest({ ...validPayload, selectedServices }),
      (error: unknown) => error instanceof ApiError && error.status === 400,
    )
  }
})

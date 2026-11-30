import assert from 'node:assert/strict'
import test from 'node:test'
import type { AdminBookingRecord } from '../../src/types/booking.js'
import { verifyBookingId } from './bookingVerification.js'

const cancelledBooking: AdminBookingRecord = {
  bookingId: 'TNS-261129-7Q4K2M8N',
  depositChoice: 'no_deposit',
  customer: { name: 'Test Customer', phone: '07000000000', email: 'test@example.com' },
  appointment: {
    date: '2026-12-01',
    startTime: '2026-12-01T08:00:00.000Z',
    endTime: '2026-12-01T09:00:00.000Z',
    localDate: '1 December 2026',
    localTime: '9:00 AM',
  },
  service: 'Gel X',
  length: 'Medium',
  addOns: [],
  total: 22_000,
  deposit: 0,
  depositStatus: 'not_paid',
  balance: 22_000,
  bookingStatus: 'cancelled',
  timezone: 'Africa/Lagos',
  createdAt: '2026-11-29T08:00:00.000Z',
  updatedAt: '2026-11-29T08:00:00.000Z',
  menuItemId: 'menu-item-id',
  serviceId: 'gel-x',
  lengthId: 'medium',
  refill: false,
  designIds: [],
  flowerFingers: 0,
  accessoryFingers: 0,
}

test('booking lookup returns existing cancelled records and normalizes the ID', async () => {
  let queriedId = ''
  const booking = await verifyBookingId(' tns-261129-7q4k2m8n ', async (id) => {
    queriedId = id
    return cancelledBooking
  })

  assert.equal(queriedId, cancelledBooking.bookingId)
  assert.equal(booking?.bookingStatus, 'cancelled')
})

test('booking lookup does not query for malformed or missing IDs', async () => {
  let queryCount = 0
  const lookup = async () => {
    queryCount += 1
    return null
  }

  assert.equal(await verifyBookingId('not-a-booking-id', lookup), null)
  assert.equal(await verifyBookingId('TNS-261129-7Q4K2M8N', lookup), null)
  assert.equal(queryCount, 1)
})

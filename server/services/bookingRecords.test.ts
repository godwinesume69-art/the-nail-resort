import assert from 'node:assert/strict'
import test from 'node:test'
import BookingModel from '../models/Booking.js'
import { toAdminBooking } from './bookingRecords.js'

test('booking records retain their saved price snapshot after menu prices change', () => {
  const document = BookingModel.hydrate({
    bookingId: 'TNS-261129-7Q4K2M8N',
    depositChoice: 'deposit',
    customer: { name: 'Test Customer', phone: '07000000000', email: 'test@example.com' },
    appointment: {
      date: '2026-12-01',
      startTime: new Date('2026-12-01T08:00:00.000Z'),
      endTime: new Date('2026-12-01T09:00:00.000Z'),
      timezone: 'Africa/Lagos',
    },
    serviceId: 'gel-x',
    menuItemId: 'menu-item-id',
    service: 'Gel X',
    lengthId: 'medium',
    length: 'Medium',
    refill: false,
    designIds: [],
    flowerFingers: 0,
    accessoryFingers: 0,
    addOns: [],
    total: 22_000,
    deposit: 13_200,
    depositStatus: 'awaiting_confirmation',
    balance: 8_800,
    bookingStatus: 'awaiting_deposit',
    createdAt: new Date('2026-11-29T08:00:00.000Z'),
    updatedAt: new Date('2026-11-29T08:00:00.000Z'),
  })

  const record = toAdminBooking(document)
  assert.equal(record.menuItemId, 'menu-item-id')
  assert.equal(record.total, 22_000)
  assert.equal(record.deposit, 13_200)
  assert.equal(record.balance, 8_800)
  assert.equal(record.selectedServices, undefined)

  document.set('selectedServices', [
    {
      menuItemId: 'menu-item-id',
      serviceId: 'gel-x',
      service: 'Gel X',
      lengthId: 'medium',
      length: 'Medium',
      price: 22_000,
    },
    {
      menuItemId: 'acrylic-toes-id',
      serviceId: 'acrylic-toes',
      service: 'Acrylic Toes',
      length: 'Not applicable',
      price: 15_000,
    },
  ])
  const multiServiceRecord = toAdminBooking(document)
  assert.equal(multiServiceRecord.selectedServices?.length, 2)
  assert.equal(multiServiceRecord.selectedServices?.[1].service, 'Acrylic Toes')
})

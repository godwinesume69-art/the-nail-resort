import type { HydratedDocument } from 'mongoose'
import type { AdminBookingRecord, BookingPublicRecord } from '../../src/types/booking.js'
import type { BookingDocument } from '../models/Booking.js'

export function toPublicBooking(document: HydratedDocument<BookingDocument>): BookingPublicRecord {
  const appointmentStart = document.appointment.startTime
  const appointmentEnd = document.appointment.endTime
  const timezone = document.appointment.timezone
  return {
    bookingId: document.bookingId,
    depositChoice: document.depositChoice,
    customer: {
      name: document.customer.name,
      phone: document.customer.phone,
      email: document.customer.email,
    },
    appointment: {
      date: document.appointment.date,
      startTime: appointmentStart.toISOString(),
      endTime: appointmentEnd.toISOString(),
      localDate: new Intl.DateTimeFormat('en-NG', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: timezone,
      }).format(appointmentStart),
      localTime: new Intl.DateTimeFormat('en-NG', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
        timeZone: timezone,
      }).format(appointmentStart),
    },
    service: document.service,
    length: document.length,
    ...(document.selectedServices?.length
      ? {
          selectedServices: document.selectedServices.map((item) => ({
            menuItemId: item.menuItemId ?? null,
            serviceId: item.serviceId,
            service: item.service,
            ...(item.lengthId ? { lengthId: item.lengthId } : {}),
            length: item.length,
            price: item.price,
            ...(item.refillDiscount ? { refillDiscount: item.refillDiscount } : {}),
          })),
        }
      : {}),
    addOns: document.addOns,
    total: document.total,
    deposit: document.deposit,
    depositStatus: document.depositStatus,
    balance: document.balance,
    bookingStatus: document.bookingStatus,
    timezone,
    createdAt: document.createdAt.toISOString(),
    updatedAt: document.updatedAt.toISOString(),
  }
}

export function toAdminBooking(document: HydratedDocument<BookingDocument>): AdminBookingRecord {
  return {
    ...toPublicBooking(document),
    serviceId: document.serviceId,
    menuItemId: document.menuItemId ?? null,
    lengthId: document.lengthId ?? null,
    refill: document.refill,
    designIds: document.designIds,
    flowerFingers: document.flowerFingers,
    accessoryFingers: document.accessoryFingers,
  }
}

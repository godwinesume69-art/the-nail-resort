import type { AdminBookingRecord } from '../../src/types/booking.js'

export type BookingLookup = (bookingId: string) => Promise<AdminBookingRecord | null>

export async function verifyBookingId(
  value: string,
  lookup: BookingLookup,
): Promise<AdminBookingRecord | null> {
  const bookingId = value.trim().toUpperCase()
  if (!/^TNS-\d{6}-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{8}$/.test(bookingId)) return null
  return lookup(bookingId)
}

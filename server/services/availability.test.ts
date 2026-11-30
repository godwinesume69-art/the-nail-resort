import assert from "node:assert/strict"
import test from "node:test"
import BookingModel from "../models/Booking.js"
import { STUDIO_HOURS } from "../config/studioHours.js"
import {
  generateAvailableSlots,
  getOccupiedBookingsFilter,
} from "./availability.js"

const configuration = {
  ...STUDIO_HOURS,
  timezone: "Africa/Lagos",
  durationMinutes: 60,
}

test("generates configured appointment slots Monday through Saturday, but not Sunday", () => {
  const now = Date.parse("2026-11-29T00:00:00.000Z")

  for (const date of [
    "2026-11-30",
    "2026-12-01",
    "2026-12-02",
    "2026-12-03",
    "2026-12-04",
    "2026-12-05",
  ]) {
    const slots = generateAvailableSlots(date, configuration, [], now)
    assert.equal(slots.length, 10, date)
    assert.equal(slots[0].start, `${date}T07:00:00.000Z`, date)
    assert.equal(slots[0].end, `${date}T08:00:00.000Z`, date)
    assert.equal(slots.at(-1)?.start, `${date}T16:00:00.000Z`, date)
    assert.equal(slots.at(-1)?.end, `${date}T17:00:00.000Z`, date)
  }

  assert.deepEqual(
    generateAvailableSlots("2026-12-06", configuration, [], now),
    [],
  )
})

test("does not offer slots overlapping a paid or confirmed booking", () => {
  const date = "2026-11-30"
  const slots = generateAvailableSlots(
    date,
    configuration,
    [
      {
        appointment: {
          startTime: new Date(`${date}T07:00:00.000Z`),
          endTime: new Date(`${date}T08:00:00.000Z`),
        },
      },
    ],
    Date.parse("2026-11-29T00:00:00.000Z"),
  )

  assert.equal(slots.length, 9)
  assert.equal(
    slots.some((slot) => slot.start === `${date}T07:00:00.000Z`),
    false,
  )
})

test("uses the configured appointment duration when generating slots", () => {
  const slots = generateAvailableSlots(
    "2026-11-30",
    { ...configuration, durationMinutes: 30 },
    [],
    Date.parse("2026-11-29T00:00:00.000Z"),
  )

  assert.equal(slots.length, 20)
  assert.equal(slots[0].end, "2026-11-30T07:30:00.000Z")
  assert.equal(slots.at(-1)?.start, "2026-11-30T16:30:00.000Z")
  assert.equal(slots.at(-1)?.end, "2026-11-30T17:00:00.000Z")
})

test("queries only paid or confirmed bookings and can exclude the booking being confirmed", () => {
  assert.deepEqual(
    getOccupiedBookingsFilter("2026-11-30", "TNS-261129-7Q4K2M8N"),
    {
      "appointment.date": "2026-11-30",
      bookingStatus: { $nin: ["cancelled", "completed"] },
      $or: [{ bookingStatus: "confirmed" }, { depositStatus: "confirmed" }],
      bookingId: { $ne: "TNS-261129-7Q4K2M8N" },
    },
  )
})

test("booking slot keys have a unique sparse index for atomic confirmation", () => {
  const slotIndex = BookingModel.schema
    .indexes()
    .find(([fields]) => fields["appointment.slotKey"] === 1)

  assert.ok(slotIndex)
  assert.equal(slotIndex[1].unique, true)
  assert.equal(slotIndex[1].sparse, true)
})

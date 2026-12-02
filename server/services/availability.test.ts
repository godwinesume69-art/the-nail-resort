import assert from "node:assert/strict"
import test from "node:test"
import BookingModel from "../models/Booking.js"
import {
  generateAvailableSlots,
  getOccupiedBookingsFilter,
} from "./availability.js"

const configuration = {
  timezone: "Africa/Lagos",
  durationMinutes: 120,
  opensAt: "07:00",
  closesAt: "19:00",
  workingDays: [1, 2, 3, 4, 5, 6],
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
    assert.deepEqual(
      slots.map((slot) => slot.start),
      [6, 8, 10, 12, 14, 16].map((hour) => `${date}T${String(hour).padStart(2, "0")}:00:00.000Z`),
      date,
    )
    assert.equal(slots.length, 6, date)
    assert.equal(slots[0].end, `${date}T08:00:00.000Z`, date)
    assert.equal(slots.at(-1)?.end, `${date}T18:00:00.000Z`, date)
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
          startTime: new Date(`${date}T08:00:00.000Z`),
          endTime: new Date(`${date}T10:00:00.000Z`),
        },
      },
    ],
    Date.parse("2026-11-29T00:00:00.000Z"),
  )

  assert.equal(slots.length, 5)
  assert.equal(
    slots.some((slot) => slot.start === `${date}T08:00:00.000Z`),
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

  assert.equal(slots.length, 24)
  assert.equal(slots[0].end, "2026-11-30T06:30:00.000Z")
  assert.equal(slots.at(-1)?.start, "2026-11-30T17:30:00.000Z")
  assert.equal(slots.at(-1)?.end, "2026-11-30T18:00:00.000Z")
})

test("a closed date overrides a normally open weekday", () => {
  const slots = generateAvailableSlots(
    "2026-12-07",
    configuration,
    [],
    Date.parse("2026-11-29T00:00:00.000Z"),
    { closed: true },
  )

  assert.deepEqual(slots, [])
})

test("an explicitly reopened Sunday uses the default opening hours", () => {
  const slots = generateAvailableSlots(
    "2026-12-06",
    configuration,
    [],
    Date.parse("2026-11-29T00:00:00.000Z"),
    { closed: false },
  )

  assert.equal(slots.length, 6)
  assert.equal(slots[0].start, "2026-12-06T06:00:00.000Z")
})

test("a blocked period removes overlapping slots and removing it restores them", () => {
  const date = "2026-12-10"
  const now = Date.parse("2026-11-29T00:00:00.000Z")
  const blockedSlots = generateAvailableSlots(
    date,
    configuration,
    [],
    now,
    { blockedPeriods: [{ startTime: "13:00", endTime: "17:00" }] },
  )
  const reopenedSlots = generateAvailableSlots(date, configuration, [], now)

  assert.equal(blockedSlots.length, 4)
  assert.equal(blockedSlots.some((slot) => slot.start === `${date}T12:00:00.000Z`), false)
  assert.equal(blockedSlots.some((slot) => slot.start === `${date}T14:00:00.000Z`), false)
  assert.equal(reopenedSlots.length, 6)
  assert.equal(reopenedSlots.some((slot) => slot.start === `${date}T12:00:00.000Z`), true)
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

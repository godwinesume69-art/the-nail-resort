import mongoose, { Schema, type InferSchemaType } from 'mongoose'
import type {
  BookingStatus,
  DepositStatus,
} from '../../src/types/booking.js'

const customerSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    phone: { type: String, required: true, trim: true, maxlength: 40 },
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
  },
  { _id: false },
)

const appointmentSchema = new Schema(
  {
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    startTime: { type: Date, required: true },
    endTime: { type: Date, required: true },
    timezone: { type: String, required: true },
    slotKey: { type: String },
  },
  { _id: false },
)

const selectedServiceSchema = new Schema(
  {
    menuItemId: { type: String, default: null },
    serviceId: { type: String, required: true },
    service: { type: String, required: true },
    lengthId: { type: String, default: null },
    length: { type: String, required: true },
    price: { type: Number, required: true, min: 0 },
    refillDiscount: { type: Number, min: 0, default: 0 },
  },
  { _id: false },
)

const bookingSchema = new Schema(
  {
    bookingId: {
      type: String,
      required: true,
      immutable: true,
      match: /^TNS-\d{6}-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{8}$/,
    },
    depositChoice: { type: String, required: true, enum: ['deposit', 'no_deposit'] },
    customer: { type: customerSchema, required: true },
    appointment: { type: appointmentSchema, required: true },
    serviceId: { type: String, required: true },
    menuItemId: { type: String, default: null },
    service: { type: String, required: true },
    lengthId: { type: String, default: null },
    length: { type: String, required: true },
    selectedServices: { type: [selectedServiceSchema], default: undefined },
    refill: { type: Boolean, required: true, default: false },
    designIds: { type: [String], required: true, default: [] },
    flowerFingers: { type: Number, required: true, min: 0, max: 10, default: 0 },
    accessoryFingers: { type: Number, required: true, min: 0, max: 10, default: 0 },
    addOns: { type: [String], required: true, default: [] },
    total: { type: Number, required: true, min: 0 },
    deposit: { type: Number, required: true, min: 0 },
    depositStatus: {
      type: String,
      required: true,
      enum: ['not_paid', 'awaiting_confirmation', 'confirmed'] satisfies DepositStatus[],
    },
    balance: { type: Number, required: true, min: 0 },
    bookingStatus: {
      type: String,
      required: true,
      enum: ['pending', 'awaiting_deposit', 'confirmed', 'completed', 'cancelled'] satisfies BookingStatus[],
    },
  },
  { timestamps: true, versionKey: false },
)

bookingSchema.index({ bookingId: 1 }, { unique: true, name: 'unique_booking_id' })
bookingSchema.index(
  { 'appointment.slotKey': 1 },
  { unique: true, sparse: true, name: 'unique_active_appointment_slot' },
)
bookingSchema.index({ 'appointment.date': 1, bookingStatus: 1, 'appointment.startTime': 1 })

export type BookingDocument = InferSchemaType<typeof bookingSchema> & {
  createdAt: Date
  updatedAt: Date
}

const BookingModel =
  (mongoose.models.Booking as mongoose.Model<BookingDocument> | undefined) ??
  mongoose.model<BookingDocument>('Booking', bookingSchema)

export default BookingModel

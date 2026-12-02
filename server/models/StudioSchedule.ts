import mongoose, { Schema, type InferSchemaType } from 'mongoose'

const weeklyHoursSchema = new Schema(
  {
    dayOfWeek: { type: Number, required: true, min: 0, max: 6 },
    isOpen: { type: Boolean, required: true },
    openingTime: { type: String, required: true, match: /^(?:[01]\d|2[0-3]):[0-5]\d$/ },
    closingTime: { type: String, required: true, match: /^(?:[01]\d|2[0-3]):[0-5]\d$/ },
  },
  { _id: false },
)

const studioScheduleSchema = new Schema(
  {
    key: { type: String, required: true, unique: true, default: 'studio' },
    appointmentDurationMinutes: { type: Number, required: true, min: 15, max: 720 },
    defaultOpeningTime: { type: String, required: true, match: /^(?:[01]\d|2[0-3]):[0-5]\d$/ },
    defaultClosingTime: { type: String, required: true, match: /^(?:[01]\d|2[0-3]):[0-5]\d$/ },
    weeklyHours: { type: [weeklyHoursSchema], required: true },
  },
  { timestamps: true, versionKey: false },
)

export type StudioScheduleDocument = InferSchemaType<typeof studioScheduleSchema> & {
  createdAt: Date
  updatedAt: Date
}

const StudioScheduleModel =
  (mongoose.models.StudioSchedule as mongoose.Model<StudioScheduleDocument> | undefined) ??
  mongoose.model<StudioScheduleDocument>('StudioSchedule', studioScheduleSchema)

export default StudioScheduleModel

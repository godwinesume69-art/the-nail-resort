import mongoose, { Schema, type InferSchemaType } from 'mongoose'

const blockedPeriodSchema = new Schema({
  startTime: { type: String, required: true, match: /^(?:[01]\d|2[0-3]):[0-5]\d$/ },
  endTime: { type: String, required: true, match: /^(?:[01]\d|2[0-3]):[0-5]\d$/ },
})

const studioDateOverrideSchema = new Schema(
  {
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    closed: { type: Boolean, default: null },
    openingTime: { type: String, default: null, match: /^(?:[01]\d|2[0-3]):[0-5]\d$/ },
    closingTime: { type: String, default: null, match: /^(?:[01]\d|2[0-3]):[0-5]\d$/ },
    blockedPeriods: { type: [blockedPeriodSchema], default: [] },
  },
  { timestamps: true, versionKey: false },
)

studioDateOverrideSchema.index({ date: 1 }, { unique: true, name: 'unique_studio_date_override' })

export type StudioDateOverrideDocument = InferSchemaType<typeof studioDateOverrideSchema> & {
  _id: mongoose.Types.ObjectId
  createdAt: Date
  updatedAt: Date
}

const StudioDateOverrideModel =
  (mongoose.models.StudioDateOverride as mongoose.Model<StudioDateOverrideDocument> | undefined) ??
  mongoose.model<StudioDateOverrideDocument>('StudioDateOverride', studioDateOverrideSchema)

export default StudioDateOverrideModel

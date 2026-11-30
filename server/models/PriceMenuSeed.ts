import mongoose, { Schema, type InferSchemaType } from 'mongoose'

const priceMenuSeedSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    status: { type: String, required: true, enum: ['seeding', 'complete'] },
  },
  { timestamps: true, versionKey: false },
)

export type PriceMenuSeedDocument = InferSchemaType<typeof priceMenuSeedSchema>

const PriceMenuSeedModel =
  (mongoose.models.PriceMenuSeed as mongoose.Model<PriceMenuSeedDocument> | undefined) ??
  mongoose.model<PriceMenuSeedDocument>('PriceMenuSeed', priceMenuSeedSchema)

export default PriceMenuSeedModel

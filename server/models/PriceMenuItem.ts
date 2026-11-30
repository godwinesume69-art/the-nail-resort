import mongoose, { Schema, type InferSchemaType } from 'mongoose'

const priceMenuItemSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 1, maxlength: 120 },
    category: { type: String, required: true, trim: true, minlength: 1, maxlength: 80 },
    length: { type: String, required: true, trim: true, maxlength: 80, default: '' },
    price: { type: Number, required: true, min: 1, max: 1_000_000 },
    durationMinutes: { type: Number, min: 1, max: 720, default: null },
    image: { type: String, trim: true, maxlength: 2048, default: '' },
    published: { type: Boolean, required: true, default: true },
    serviceId: { type: String, default: null },
    lengthId: { type: String, default: null },
    seedKey: { type: String, select: false },
  },
  { timestamps: true, versionKey: false },
)

priceMenuItemSchema.index({ seedKey: 1 }, { unique: true, sparse: true, name: 'unique_default_menu_item' })
priceMenuItemSchema.index({ published: 1, category: 1, name: 1 })

export type PriceMenuItemDocument = InferSchemaType<typeof priceMenuItemSchema> & {
  _id: mongoose.Types.ObjectId
  createdAt: Date
  updatedAt: Date
}

const PriceMenuItemModel =
  (mongoose.models.PriceMenuItem as mongoose.Model<PriceMenuItemDocument> | undefined) ??
  mongoose.model<PriceMenuItemDocument>('PriceMenuItem', priceMenuItemSchema)

export default PriceMenuItemModel

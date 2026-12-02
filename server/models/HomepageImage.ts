import mongoose, { Schema, type InferSchemaType } from 'mongoose'
import { MENU_IMAGE_CONTENT_TYPES } from '../services/menuImages.js'

const homepageImageSchema = new Schema(
  {
    contentType: { type: String, required: true, enum: MENU_IMAGE_CONTENT_TYPES },
    data: { type: Buffer, required: true },
  },
  { timestamps: true, versionKey: false },
)

export type HomepageImageDocument = InferSchemaType<typeof homepageImageSchema> & {
  _id: mongoose.Types.ObjectId
}

const HomepageImageModel =
  (mongoose.models.HomepageImage as mongoose.Model<HomepageImageDocument> | undefined) ??
  mongoose.model<HomepageImageDocument>('HomepageImage', homepageImageSchema)

export default HomepageImageModel

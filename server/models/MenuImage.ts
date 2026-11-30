import mongoose, { Schema, type InferSchemaType } from "mongoose"
import { MENU_IMAGE_CONTENT_TYPES } from "../services/menuImages.js"

const menuImageSchema = new Schema(
  {
    contentType: {
      type: String,
      required: true,
      enum: MENU_IMAGE_CONTENT_TYPES,
    },
    data: { type: Buffer, required: true },
  },
  { timestamps: true, versionKey: false },
)

export type MenuImageDocument = InferSchemaType<typeof menuImageSchema> & {
  _id: mongoose.Types.ObjectId
}

const MenuImageModel =
  mongoose.models.MenuImage as mongoose.Model<MenuImageDocument> | undefined ??
  mongoose.model<MenuImageDocument>("MenuImage", menuImageSchema)

export default MenuImageModel

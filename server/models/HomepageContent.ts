import mongoose, { Schema, type InferSchemaType } from 'mongoose'

const homepageContentSchema = new Schema(
  {
    key: { type: String, required: true, unique: true, default: 'homepage' },
    heroImageId: { type: String, default: null },
    aboutPrimaryImageId: { type: String, default: null },
    aboutSecondaryImageId: { type: String, default: null },
    lookbookImageIds: {
      type: [{ type: String, default: null }],
      default: () => Array.from({ length: 8 }, () => null),
    },
  },
  { timestamps: true, versionKey: false },
)

export type HomepageContentDocument = Omit<
  InferSchemaType<typeof homepageContentSchema>,
  'heroImageId' | 'aboutPrimaryImageId' | 'aboutSecondaryImageId' | 'lookbookImageIds'
> & {
  heroImageId: string | null
  aboutPrimaryImageId: string | null
  aboutSecondaryImageId: string | null
  lookbookImageIds: Array<string | null>
  createdAt: Date
  updatedAt: Date
}

const HomepageContentModel =
  (mongoose.models.HomepageContent as mongoose.Model<HomepageContentDocument> | undefined) ??
  mongoose.model<HomepageContentDocument>('HomepageContent', homepageContentSchema)

export default HomepageContentModel

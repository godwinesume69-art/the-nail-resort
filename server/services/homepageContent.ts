import HomepageContentModel, { type HomepageContentDocument } from '../models/HomepageContent.js'

export type HomepageImageSlot =
  | 'hero'
  | 'about-primary'
  | 'about-secondary'
  | `lookbook-${string}`

function isDuplicateKeyError(error: unknown): error is { code: number } {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 11000
}

export async function getHomepageContentDocument() {
  try {
    const document = await HomepageContentModel.findOneAndUpdate(
      { key: 'homepage' },
      { $setOnInsert: { key: 'homepage', lookbookImageIds: Array.from({ length: 8 }, () => null) } },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    ).exec()
    if (!document) throw new Error('Homepage content could not be loaded.')
    return document
  } catch (error) {
    if (!isDuplicateKeyError(error)) throw error
    const document = await HomepageContentModel.findOne({ key: 'homepage' }).exec()
    if (!document) throw error
    return document
  }
}

export function toPublicHomepageImages(document: HomepageContentDocument) {
  const imageUrl = (id: string | null | undefined) => id ? `/api/homepage/images/${id}` : null
  return {
    hero: imageUrl(document.heroImageId),
    aboutPrimary: imageUrl(document.aboutPrimaryImageId),
    aboutSecondary: imageUrl(document.aboutSecondaryImageId),
    lookbook: Array.from({ length: 8 }, (_, index) => imageUrl(document.lookbookImageIds[index])),
  }
}

export async function setHomepageImage(slot: HomepageImageSlot, imageId: string | null) {
  const document = await getHomepageContentDocument()
  if (slot === 'hero') {
    document.heroImageId = imageId
  } else if (slot === 'about-primary') {
    document.aboutPrimaryImageId = imageId
  } else if (slot === 'about-secondary') {
    document.aboutSecondaryImageId = imageId
  } else {
    const index = Number(slot.slice('lookbook-'.length)) - 1
    if (!Number.isInteger(index) || index < 0 || index > 7) {
      throw new Error('Invalid homepage image slot.')
    }
    document.lookbookImageIds[index] = imageId
    document.markModified('lookbookImageIds')
  }
  await document.save()
  return toPublicHomepageImages(document)
}

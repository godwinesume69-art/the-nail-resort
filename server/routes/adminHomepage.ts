import { Router } from 'express'
import express from 'express'
import { connectToDatabase } from '../db.js'
import { ApiError } from '../errors.js'
import HomepageImageModel from '../models/HomepageImage.js'
import {
  getHomepageContentDocument,
  setHomepageImage,
  toPublicHomepageImages,
  type HomepageImageSlot,
} from '../services/homepageContent.js'
import { MENU_IMAGE_CONTENT_TYPES, MENU_IMAGE_MAX_BYTES, validateMenuImage } from '../services/menuImages.js'

const router = Router()
const imageBodyParser = express.raw({ type: [...MENU_IMAGE_CONTENT_TYPES], limit: MENU_IMAGE_MAX_BYTES })
const LOOKBOOK_SLOT_PATTERN = /^lookbook-(0[1-8])$/

function isPayloadTooLarge(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'type' in error && error.type === 'entity.too.large'
}

function parseSlot(value: string): HomepageImageSlot {
  if (
    value === 'hero' ||
    value === 'about-primary' ||
    value === 'about-secondary' ||
    LOOKBOOK_SLOT_PATTERN.test(value)
  ) {
    return value as HomepageImageSlot
  }
  throw new ApiError(400, 'INVALID_HOMEPAGE_IMAGE_SLOT', 'Choose a valid homepage image area.')
}

router.post('/images/:slot', (request, response, next) => {
  imageBodyParser(request, response, (error) => {
    if (isPayloadTooLarge(error)) {
      next(new ApiError(413, 'IMAGE_TOO_LARGE', 'Choose an image up to 4 MB.'))
      return
    }
    next(error)
  })
}, async (request, response, next) => {
  try {
    const slot = parseSlot(request.params.slot)
    if (!Buffer.isBuffer(request.body)) {
      throw new ApiError(415, 'UNSUPPORTED_IMAGE_TYPE', 'Upload a JPEG, PNG, WebP, or GIF image.')
    }
    const contentType = validateMenuImage(request.get('content-type'), request.body)
    await connectToDatabase()
    const image = await HomepageImageModel.create({ contentType, data: request.body })
    const images = await setHomepageImage(slot, String(image._id))
    response.status(201).json({ images })
  } catch (error) {
    next(error)
  }
})

router.delete('/images/:slot', async (request, response, next) => {
  try {
    const slot = parseSlot(request.params.slot)
    await connectToDatabase()
    const images = await setHomepageImage(slot, null)
    response.json({ images })
  } catch (error) {
    next(error)
  }
})

router.get('/', async (_request, response, next) => {
  try {
    await connectToDatabase()
    const content = await getHomepageContentDocument()
    response.setHeader('Cache-Control', 'no-store')
    response.json({ images: toPublicHomepageImages(content) })
  } catch (error) {
    next(error)
  }
})

export default router

import { Router } from 'express'
import { connectToDatabase } from '../db.js'
import { ApiError } from '../errors.js'
import HomepageImageModel from '../models/HomepageImage.js'
import { getHomepageContentDocument, toPublicHomepageImages } from '../services/homepageContent.js'

const router = Router()

router.get('/images/:id', async (request, response, next) => {
  try {
    const id = request.params.id
    if (!/^[a-f\d]{24}$/i.test(id)) {
      throw new ApiError(404, 'HOMEPAGE_IMAGE_NOT_FOUND', 'That homepage image could not be found.')
    }
    await connectToDatabase()
    const image = await HomepageImageModel.findById(id).select('contentType data').lean().exec()
    if (!image) throw new ApiError(404, 'HOMEPAGE_IMAGE_NOT_FOUND', 'That homepage image could not be found.')
    const data = Buffer.from(image.data.value())
    response.setHeader('Content-Type', image.contentType)
    response.setHeader('Content-Length', data.byteLength)
    response.setHeader('Cache-Control', 'public, max-age=31536000, immutable')
    response.end(data)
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

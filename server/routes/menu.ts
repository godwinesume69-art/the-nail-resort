import { Router } from 'express'
import { connectToDatabase } from '../db.js'
import MenuImageModel from '../models/MenuImage.js'
import { listPublishedPriceMenu, mongoPriceMenuRepository, type PriceMenuRepository } from '../services/priceMenu.js'

export function createPublicMenuRouter(
  repository: PriceMenuRepository = mongoPriceMenuRepository,
  connect: () => Promise<void> = connectToDatabase,
) {
  const router = Router()
  router.get('/images/:id', async (request, response, next) => {
    try {
      const id = request.params.id
      if (!/^[a-f\d]{24}$/i.test(id)) {
        response.status(404).end()
        return
      }
      await connect()
      const image = await MenuImageModel.findById(id).select('contentType data').lean().exec()
      if (!image) {
        response.status(404).end()
        return
      }
      const data = Buffer.from(image.data.value())
      response.setHeader('Content-Type', image.contentType)
      response.setHeader('Content-Length', data.byteLength)
      response.setHeader('X-Content-Type-Options', 'nosniff')
      response.setHeader('Cache-Control', 'public, max-age=3600')
      response.end(data)
    } catch (error) {
      next(error)
    }
  })

  router.get('/', async (_request, response, next) => {
    try {
      await connect()
      response.json({ items: await listPublishedPriceMenu(repository) })
    } catch (error) {
      next(error)
    }
  })
  return router
}

export default createPublicMenuRouter()

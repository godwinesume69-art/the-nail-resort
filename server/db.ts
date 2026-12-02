import mongoose from 'mongoose'
import BookingModel from './models/Booking.js'
import PriceMenuItemModel from './models/PriceMenuItem.js'
import PriceMenuSeedModel from './models/PriceMenuSeed.js'
import StudioScheduleModel from './models/StudioSchedule.js'
import StudioDateOverrideModel from './models/StudioDateOverride.js'
import HomepageContentModel from './models/HomepageContent.js'
import HomepageImageModel from './models/HomepageImage.js'
import { getMongoUri } from './config/environment.js'
import { DatabaseConnectionError } from './errors.js'
import { ensureDefaultPriceMenu } from './services/priceMenu.js'

let connectionPromise: Promise<void> | null = null
let initializedUri: string | null = null

export async function connectToDatabase() {
  const uri = getMongoUri()
  if (mongoose.connection.readyState === 1 && initializedUri === uri) return

  if (!connectionPromise) {
    const connection = mongoose.connection.readyState === 1
      ? Promise.resolve()
      : mongoose.connect(uri, { serverSelectionTimeoutMS: 8000, autoIndex: true }).then(() => undefined)
    const safeConnection = connection.catch(() => {
      throw new DatabaseConnectionError()
    })
    const pendingConnection = safeConnection.then(async () => {
      await BookingModel.init()
      await PriceMenuItemModel.init()
      await PriceMenuSeedModel.init()
      await StudioScheduleModel.init()
      await StudioDateOverrideModel.init()
      await HomepageContentModel.init()
      await HomepageImageModel.init()
      await BookingModel.updateMany(
        {
          'appointment.slotKey': { $exists: true },
          $or: [
            {
              bookingStatus: { $in: ['pending', 'awaiting_deposit'] },
              depositStatus: { $ne: 'confirmed' },
            },
            { bookingStatus: { $in: ['cancelled', 'completed'] } },
          ],
        },
        { $unset: { 'appointment.slotKey': 1 } },
      )
      await ensureDefaultPriceMenu()
      initializedUri = uri
    })
    connectionPromise = pendingConnection
    try {
      await pendingConnection
    } finally {
      if (connectionPromise === pendingConnection) connectionPromise = null
    }
    return
  }

  await connectionPromise
}

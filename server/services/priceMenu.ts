import type { PriceMenuItem, PriceMenuItemInput } from '../../src/types/priceMenu.js'
import { SERVICES } from '../../src/data/services.js'
import type { Service } from '../../src/data/services.js'
import PriceMenuItemModel, { type PriceMenuItemDocument } from '../models/PriceMenuItem.js'
import PriceMenuSeedModel from '../models/PriceMenuSeed.js'
import { parsePriceMenuItemInput } from '../validation/priceMenu.js'

export interface PriceMenuRepository {
  listPublished(): Promise<PriceMenuItem[]>
  listAll(): Promise<PriceMenuItem[]>
  create(input: PriceMenuItemInput): Promise<PriceMenuItem>
  update(id: string, input: PriceMenuItemInput): Promise<PriceMenuItem | null>
  remove(id: string): Promise<boolean>
}

function toPriceMenuItem(document: PriceMenuItemDocument | Record<string, unknown>): PriceMenuItem {
  const record = document as PriceMenuItemDocument
  return {
    id: String(record._id),
    name: record.name,
    category: record.category,
    length: record.length,
    price: record.price,
    durationMinutes: record.durationMinutes ?? null,
    image: record.image,
    published: record.published,
    createdAt: new Date(record.createdAt).toISOString(),
    updatedAt: new Date(record.updatedAt).toISOString(),
  }
}

export const mongoPriceMenuRepository: PriceMenuRepository = {
  async listPublished() {
    const documents = await PriceMenuItemModel.find({ published: true })
      .sort({ category: 1, name: 1, length: 1 })
      .exec()
    return documents.map(toPriceMenuItem)
  },
  async listAll() {
    const documents = await PriceMenuItemModel.find({})
      .sort({ category: 1, name: 1, length: 1 })
      .exec()
    return documents.map(toPriceMenuItem)
  },
  async create(input) {
    const document = await PriceMenuItemModel.create(input)
    return toPriceMenuItem(document)
  },
  async update(id, input) {
    const document = await PriceMenuItemModel.findByIdAndUpdate(id, input, {
      new: true,
      runValidators: true,
    }).exec()
    return document ? toPriceMenuItem(document) : null
  },
  async remove(id) {
    const document = await PriceMenuItemModel.findByIdAndDelete(id).exec()
    return Boolean(document)
  },
}

export function listPublishedPriceMenu(repository: PriceMenuRepository = mongoPriceMenuRepository) {
  return repository.listPublished()
}

export function listAdminPriceMenu(repository: PriceMenuRepository = mongoPriceMenuRepository) {
  return repository.listAll()
}

export function createPriceMenuItem(
  value: unknown,
  repository: PriceMenuRepository = mongoPriceMenuRepository,
) {
  return repository.create(parsePriceMenuItemInput(value))
}

export function updatePriceMenuItem(
  id: string,
  value: unknown,
  repository: PriceMenuRepository = mongoPriceMenuRepository,
) {
  return repository.update(
    id,
    parsePriceMenuItemInput(value, { allowUnconfiguredDuration: true }),
  )
}

export function deletePriceMenuItem(
  id: string,
  repository: PriceMenuRepository = mongoPriceMenuRepository,
) {
  return repository.remove(id)
}

export function toPriceMenuPricingItem(item: PriceMenuItemDocument) {
  return {
    id: String(item._id),
    serviceId: item.serviceId ?? String(item._id),
    lengthId: item.lengthId ?? null,
    name: item.name,
    length: item.length,
    price: item.price,
    published: item.published,
  }
}

export function getDefaultPriceMenuSeed() {
  return SERVICES.flatMap((service: Service) => {
    const variants = service.lengths?.map((length) => ({
      lengthId: length.id,
      length: length.label,
      price: length.price,
    })) ?? [{
      lengthId: null,
      length: '',
      price: service.price ?? 0,
    }]

    return variants.map((variant) => ({
      seedKey: `${service.id}:${variant.lengthId ?? 'standard'}`,
      serviceId: service.id,
      lengthId: variant.lengthId,
      name: variant.length ? `${variant.length} ${service.name}` : service.name,
      category: service.category,
      length: variant.length,
      price: variant.price,
      durationMinutes: null,
      image: '',
      published: true,
    }))
  })
}

function isDuplicateKeyError(error: unknown): error is { code: number } {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 11000
}

export async function ensureDefaultPriceMenu() {
  const key = 'central-service-catalog-v1'
  const currentSeed = await PriceMenuSeedModel.findOne({ key }).exec()
  if (currentSeed?.status === 'complete') return

  if (!currentSeed) {
    try {
      await PriceMenuSeedModel.create({ key, status: 'seeding' })
    } catch (error) {
      if (!isDuplicateKeyError(error)) throw error
    }
  }

  const defaults = getDefaultPriceMenuSeed()
  try {
    await PriceMenuItemModel.bulkWrite(
      defaults.map((item) => ({
        updateOne: {
          filter: { seedKey: item.seedKey },
          update: { $setOnInsert: item },
          upsert: true,
        },
      })),
      { ordered: false },
    )
  } catch (error) {
    if (!isDuplicateKeyError(error)) throw error
  }
  await PriceMenuSeedModel.updateOne({ key }, { $set: { status: 'complete' } }).exec()
}

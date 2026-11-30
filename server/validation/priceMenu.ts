import { REFILL_DISCOUNT } from '../../src/data/services.js'
import type { PriceMenuItemInput } from '../../src/types/priceMenu.js'
import { ApiError } from '../errors.js'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function requiredText(value: unknown, field: string, maximumLength: number) {
  if (typeof value !== 'string' || value.trim().length === 0 || value.trim().length > maximumLength) {
    throw new ApiError(400, 'INVALID_MENU_ITEM', `Please check the ${field} field.`)
  }
  return value.trim()
}

function optionalText(value: unknown, field: string, maximumLength: number) {
  if (value === undefined || value === null || value === '') return ''
  if (typeof value !== 'string' || value.trim().length > maximumLength) {
    throw new ApiError(400, 'INVALID_MENU_ITEM', `Please check the ${field} field.`)
  }
  return value.trim()
}

function parseImage(value: unknown) {
  const image = optionalText(value, 'image', 2048)
  if (!image) return ''

  if (image.startsWith('/') && !image.startsWith('//') && !image.includes('\\')) {
    return image
  }

  try {
    const url = new URL(image)
    if (url.protocol === 'https:' && !url.username && !url.password) return image
  } catch {
    // Report the same validation error for malformed and unsupported URLs.
  }
  throw new ApiError(400, 'INVALID_MENU_ITEM', 'Use a secure image URL or a same-site image path.')
}

export function parsePriceMenuItemInput(
  value: unknown,
  options: { allowUnconfiguredDuration?: boolean } = {},
): PriceMenuItemInput {
  if (!isRecord(value)) {
    throw new ApiError(400, 'INVALID_MENU_ITEM', 'Enter the price-menu item details.')
  }

  const name = requiredText(value.name, 'name', 120)
  const category = requiredText(value.category, 'category', 80)
  const length = optionalText(value.length, 'length / type', 80)
  const price = value.price
  const durationMinutes = value.durationMinutes
  if (!Number.isSafeInteger(price) || typeof price !== 'number' || price <= 0 || price > 1_000_000) {
    throw new ApiError(400, 'INVALID_MENU_ITEM', 'Enter a valid positive price.')
  }
  if (length && price <= REFILL_DISCOUNT) {
    throw new ApiError(400, 'INVALID_MENU_ITEM', 'Length-based services must exceed the refill discount.')
  }
  const durationIsUnconfigured =
    options.allowUnconfiguredDuration === true &&
    (durationMinutes === null || durationMinutes === '')
  if (!durationIsUnconfigured && (
    !Number.isSafeInteger(durationMinutes) ||
    typeof durationMinutes !== 'number' ||
    durationMinutes < 1 ||
    durationMinutes > 720
  )) {
    throw new ApiError(400, 'INVALID_MENU_ITEM', 'Enter a duration between 1 and 720 minutes.')
  }
  if (typeof value.published !== 'boolean') {
    throw new ApiError(400, 'INVALID_MENU_ITEM', 'Choose whether this item is published.')
  }
  const parsedDuration = durationIsUnconfigured
    ? null
    : typeof durationMinutes === 'number'
      ? durationMinutes
      : null

  return {
    name,
    category,
    length,
    price,
    durationMinutes: parsedDuration,
    image: parseImage(value.image),
    published: value.published,
  }
}

import assert from 'node:assert/strict'
import { once } from 'node:events'
import express from 'express'
import test from 'node:test'
import type { PriceMenuItem, PriceMenuItemInput } from '../../src/types/priceMenu.js'
import { createPublicMenuRouter } from '../routes/menu.js'
import { ApiError } from '../errors.js'
import {
  createPriceMenuItem,
  deletePriceMenuItem,
  getDefaultPriceMenuSeed,
  listAdminPriceMenu,
  listPublishedPriceMenu,
  updatePriceMenuItem,
  type PriceMenuRepository,
} from './priceMenu.js'

class InMemoryPriceMenuRepository implements PriceMenuRepository {
  items: PriceMenuItem[] = []
  nextId = 1

  async listPublished() {
    return this.items.filter((item) => item.published)
  }

  async listAll() {
    return this.items
  }

  async create(input: PriceMenuItemInput) {
    const item = this.buildItem(input)
    this.items.push(item)
    return item
  }

  async update(id: string, input: PriceMenuItemInput) {
    const index = this.items.findIndex((item) => item.id === id)
    if (index === -1) return null
    const item = { ...this.items[index], ...input, updatedAt: new Date().toISOString() }
    this.items[index] = item
    return item
  }

  async remove(id: string) {
    const previousLength = this.items.length
    this.items = this.items.filter((item) => item.id !== id)
    return this.items.length !== previousLength
  }

  private buildItem(input: PriceMenuItemInput): PriceMenuItem {
    const now = new Date().toISOString()
    return {
      ...input,
      id: String(this.nextId++),
      createdAt: now,
      updatedAt: now,
    }
  }
}

function validInput(overrides: Partial<PriceMenuItemInput> = {}): PriceMenuItemInput {
  return {
    name: 'Medium Gel X',
    category: 'Gel X',
    length: 'Medium',
    price: 22_000,
    durationMinutes: 90,
    image: '',
    published: true,
    ...overrides,
  }
}

test('menu CRUD validates input and published reads omit unpublished items', async () => {
  const repository = new InMemoryPriceMenuRepository()
  const created = await createPriceMenuItem(validInput(), repository)
  assert.equal(created.price, 22_000)

  const updated = await updatePriceMenuItem(created.id, validInput({
    price: 24_000,
    durationMinutes: null,
    published: false,
  }), repository)
  assert.equal(updated?.price, 24_000)
  assert.equal(updated?.durationMinutes, null)
  assert.deepEqual(await listPublishedPriceMenu(repository), [])
  assert.equal((await listAdminPriceMenu(repository)).length, 1)

  assert.equal(await deletePriceMenuItem(created.id, repository), true)
  assert.equal(await deletePriceMenuItem(created.id, repository), false)
  assert.throws(
    () => createPriceMenuItem(validInput({ price: 0 }), repository),
    (error: unknown) => error instanceof ApiError && error.code === 'INVALID_MENU_ITEM',
  )
  assert.throws(
    () => createPriceMenuItem(validInput({ durationMinutes: 0 }), repository),
    (error: unknown) => error instanceof ApiError && error.code === 'INVALID_MENU_ITEM',
  )
})

test('default menu seeding preserves the approved service prices without inventing durations', () => {
  const items = getDefaultPriceMenuSeed()
  const price = (key: string) => items.find((item) => item.seedKey === key)

  assert.equal(price('gel-x:medium')?.price, 22_000)
  assert.equal(price('gel-x:medium')?.durationMinutes, null)
  assert.equal(price('acrylic:xtra-long')?.price, 32_000)
  assert.equal(price('builder-gel-soft:short')?.price, 18_000)
  assert.equal(price('builder-gel-hard:long')?.price, 26_000)
  assert.equal(price('builder-gel-poly:medium')?.price, 22_000)
  assert.equal(price('gel-stick-on:standard')?.price, 16_000)
  assert.equal(price('overlays:standard')?.price, 20_000)
  assert.equal(price('acrylic-toes:standard')?.price, 15_000)
  assert.equal(price('soak-offs:standard')?.price, 6_000)
})

test('public menu endpoint returns only published items', async (context) => {
  const repository = new InMemoryPriceMenuRepository()
  repository.items = [
    { ...validInput(), id: 'published', createdAt: '', updatedAt: '' },
    { ...validInput({ name: 'Draft Set', published: false }), id: 'draft', createdAt: '', updatedAt: '' },
  ]
  const app = express()
  app.use('/api/menu', createPublicMenuRouter(repository, async () => {}))
  const server = app.listen(0, '127.0.0.1')
  context.after(() => server.close())
  await once(server, 'listening')

  const address = server.address()
  assert.ok(address && typeof address !== 'string')
  const response = await fetch(`http://127.0.0.1:${address.port}/api/menu`)
  assert.equal(response.status, 200)
  const body = await response.json() as { items: PriceMenuItem[] }
  assert.deepEqual(body.items.map((item) => item.id), ['published'])
})

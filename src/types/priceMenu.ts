export interface PriceMenuItem {
  id: string
  name: string
  category: string
  length: string
  price: number
  durationMinutes: number | null
  image: string
  published: boolean
  createdAt: string
  updatedAt: string
}

export interface PriceMenuItemInput {
  name: string
  category: string
  length: string
  price: number
  durationMinutes: number | null
  image: string
  published: boolean
}

export interface PriceMenuResponse {
  items: PriceMenuItem[]
}

export interface PriceMenuItemResponse {
  item: PriceMenuItem
}

export type DepositChoice = 'deposit' | 'no_deposit'
export type DepositStatus = 'not_paid' | 'awaiting_confirmation' | 'confirmed'
export type BookingStatus = 'pending' | 'awaiting_deposit' | 'confirmed' | 'completed' | 'cancelled'
export interface BookingCustomer {
  name: string
  phone: string
  email: string
}

export interface SelectedServiceRequest {
  menuItemId: string
  serviceId?: string
  service?: string
  lengthId?: string
  length?: string
  price?: number
}

export interface BookingSelectedService {
  menuItemId: string | null
  serviceId: string
  service: string
  lengthId?: string
  length: string
  price: number
  refillDiscount?: number
}

export interface CreateBookingRequest {
  bookingId: string
  menuItemId?: string
  selectedServices?: SelectedServiceRequest[]
  customer: BookingCustomer
  appointment: {
    date: string
    startTime: string
    endTime: string
    timezone: string
  }
  serviceId: string
  lengthId?: string
  refill: boolean
  addOns: {
    designIds: string[]
    flowerFingers: number
    accessoryFingers: number
  }
  depositChoice: DepositChoice
  depositStatus: Exclude<DepositStatus, 'confirmed'>
  total: number
  deposit: number
  balance: number
}

export interface BookingPublicRecord {
  bookingId: string
  depositChoice: DepositChoice
  customer: BookingCustomer
  appointment: {
    date: string
    startTime: string
    endTime: string
    localDate: string
    localTime: string
  }
  service: string
  length: string
  selectedServices?: BookingSelectedService[]
  addOns: string[]
  total: number
  deposit: number
  depositStatus: DepositStatus
  balance: number
  bookingStatus: BookingStatus
  timezone: string
  createdAt: string
  updatedAt: string
}

export interface AdminBookingRecord extends BookingPublicRecord {
  menuItemId: string | null
  serviceId: string
  lengthId: string | null
  refill: boolean
  designIds: string[]
  flowerFingers: number
  accessoryFingers: number
}

export interface AvailabilitySlot {
  start: string
  end: string
  available: true
}

export interface AvailabilityResponse {
  date: string
  timezone: string
  slots: AvailabilitySlot[]
}

export interface CreateBookingResponse {
  booking: BookingPublicRecord
}

export interface AdminBookingListResponse {
  bookings: AdminBookingRecord[]
  stats: {
    total: number
    pending: number
    awaitingDeposit: number
    confirmed: number
    completed: number
  }
}

export interface ApiErrorResponse {
  error: string
  message?: string
}

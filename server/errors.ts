import { ConfigurationError } from './config/environment.js'

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

export class DatabaseConnectionError extends Error {
  constructor() {
    super('MongoDB is unavailable. Verify MONGODB_URI in the API .env file and check database network access.')
    this.name = 'DatabaseConnectionError'
  }
}

export function safeErrorResponse(error: unknown) {
  if (error instanceof ApiError) {
    return {
      status: error.status,
      body: { error: error.code, message: error.message },
    }
  }

  if (error instanceof ConfigurationError) {
    return {
      status: 503,
      body: { error: error.code, message: error.message },
    }
  }

  if (error instanceof DatabaseConnectionError) {
    console.error('MongoDB connection failed. Check MONGODB_URI and database network access.')
    return {
      status: 503,
      body: { error: 'DATABASE_UNAVAILABLE', message: error.message },
    }
  }

  if (error instanceof Error && 'code' in error && error.code === 11000) {
    return {
      status: 409,
      body: {
        error: 'SLOT_UNAVAILABLE',
        message: 'That appointment time is no longer available. Choose another time.',
      },
    }
  }

  console.error('API request failed:', error instanceof Error ? error.name : 'UnknownError')
  return {
    status: 503,
    body: {
      error: 'SERVICE_UNAVAILABLE',
      message: 'The service is temporarily unavailable. Please try again.',
    },
  }
}

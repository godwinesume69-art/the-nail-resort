import { STUDIO_HOURS } from './studioHours.js'

export class ConfigurationError extends Error {
  constructor(
    public readonly code: string,
    message: string,
  ) {
    super(message)
    this.name = 'ConfigurationError'
  }
}

export function getAvailabilityConfiguration() {
  const timezone = process.env.STUDIO_TIMEZONE?.trim()
  const durationValue = process.env.APPOINTMENT_DURATION_MINUTES?.trim()

  if (!timezone) {
    throw new ConfigurationError(
      'AVAILABILITY_NOT_CONFIGURED',
      'STUDIO_TIMEZONE is required for booking availability. Set it to the studio IANA timezone in the API .env file.',
    )
  }
  if (!durationValue) {
    throw new ConfigurationError(
      'AVAILABILITY_NOT_CONFIGURED',
      'APPOINTMENT_DURATION_MINUTES is required for booking availability. Set the actual appointment length in the API .env file.',
    )
  }

  const durationMinutes = Number(durationValue)
  try {
    new Intl.DateTimeFormat('en-NG', { timeZone: timezone })
  } catch {
    throw new ConfigurationError(
      'AVAILABILITY_NOT_CONFIGURED',
      'STUDIO_TIMEZONE must be a valid IANA timezone. Correct it in the API .env file.',
    )
  }

  if (!Number.isInteger(durationMinutes) || durationMinutes < 1 || durationMinutes > 720) {
    throw new ConfigurationError(
      'AVAILABILITY_NOT_CONFIGURED',
      'APPOINTMENT_DURATION_MINUTES must be a whole number from 1 to 720. Correct it in the API .env file.',
    )
  }

  return {
    timezone,
    durationMinutes,
    ...STUDIO_HOURS,
  }
}

export function getMongoUri() {
  const uri = process.env.MONGODB_URI?.trim()
  if (!uri) {
    throw new ConfigurationError(
      'DATABASE_NOT_CONFIGURED',
      'MONGODB_URI is required for database-backed API features. Set it in the API .env file.',
    )
  }
  return uri
}

export function getAdminConfiguration() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase() ?? ''
  const passwordHash = process.env.ADMIN_PASSWORD_HASH?.trim() ?? ''
  const jwtSecret = process.env.JWT_SECRET ?? ''

  const issues: string[] = []
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    issues.push('ADMIN_EMAIL is missing or invalid')
  }
  if (!passwordHash || !/^\$2[aby]\$\d{2}\$/.test(passwordHash)) {
    issues.push('ADMIN_PASSWORD_HASH is missing or is not a bcrypt hash')
  }
  if (!jwtSecret.trim() || jwtSecret.length < 32) {
    issues.push('JWT_SECRET is missing or shorter than 32 characters')
  }

  if (issues.length > 0) {
    throw new ConfigurationError(
      'ADMIN_AUTH_NOT_CONFIGURED',
      `Admin authentication configuration is incomplete: ${issues.join('; ')}. Configure these values in the API .env file; generate local credentials with npm run setup:admin.`,
    )
  }

  return { email, passwordHash, jwtSecret }
}

import assert from 'node:assert/strict'
import test from 'node:test'
import { ConfigurationError, getAdminConfiguration, getAvailabilityConfiguration, getMongoUri } from './environment.js'

const environmentKeys = [
  'MONGODB_URI',
  'STUDIO_TIMEZONE',
  'APPOINTMENT_DURATION_MINUTES',
  'ADMIN_EMAIL',
  'ADMIN_PASSWORD_HASH',
  'JWT_SECRET',
]

function withCleanEnvironment(run: () => void) {
  const previous = Object.fromEntries(environmentKeys.map((key) => [key, process.env[key]]))
  for (const key of environmentKeys) delete process.env[key]

  try {
    run()
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
  }
}

test('missing MongoDB configuration identifies the required server variable without values', () => {
  withCleanEnvironment(() => {
    assert.throws(
      () => getMongoUri(),
      (error: unknown) =>
        error instanceof ConfigurationError &&
        error.code === 'DATABASE_NOT_CONFIGURED' &&
        error.message.includes('MONGODB_URI') &&
        error.message.includes('API .env'),
    )
  })
})

test('booking configuration reports the missing or invalid studio setting', () => {
  withCleanEnvironment(() => {
    assert.throws(
      () => getAvailabilityConfiguration(),
      (error: unknown) => error instanceof ConfigurationError && error.message.includes('STUDIO_TIMEZONE'),
    )

    process.env.STUDIO_TIMEZONE = 'Not/A_Timezone'
    process.env.APPOINTMENT_DURATION_MINUTES = '60'
    assert.throws(
      () => getAvailabilityConfiguration(),
      (error: unknown) => error instanceof ConfigurationError && error.message.includes('STUDIO_TIMEZONE'),
    )

    process.env.STUDIO_TIMEZONE = 'Africa/Lagos'
    process.env.APPOINTMENT_DURATION_MINUTES = 'not-a-duration'
    assert.throws(
      () => getAvailabilityConfiguration(),
      (error: unknown) =>
        error instanceof ConfigurationError && error.message.includes('APPOINTMENT_DURATION_MINUTES'),
    )
  })
})

test('admin configuration reports required variable names and never echoes supplied values', () => {
  withCleanEnvironment(() => {
    assert.throws(
      () => getAdminConfiguration(),
      (error: unknown) =>
        error instanceof ConfigurationError &&
        error.code === 'ADMIN_AUTH_NOT_CONFIGURED' &&
        ['ADMIN_EMAIL', 'ADMIN_PASSWORD_HASH', 'JWT_SECRET'].every((name) => error.message.includes(name)),
    )

    process.env.ADMIN_EMAIL = 'not-an-email'
    process.env.ADMIN_PASSWORD_HASH = 'private-hash-placeholder'
    process.env.JWT_SECRET = 'private-jwt-placeholder'
    assert.throws(
      () => getAdminConfiguration(),
      (error: unknown) =>
        error instanceof ConfigurationError &&
        !error.message.includes('private-hash-placeholder') &&
        !error.message.includes('private-jwt-placeholder'),
    )
  })
})

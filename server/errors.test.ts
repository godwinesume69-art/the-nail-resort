import assert from 'node:assert/strict'
import test from 'node:test'
import { ConfigurationError } from './config/environment.js'
import { DatabaseConnectionError, safeErrorResponse } from './errors.js'

test('configuration responses identify the missing setting without exposing values', () => {
  const result = safeErrorResponse(new ConfigurationError(
    'DATABASE_NOT_CONFIGURED',
    'MONGODB_URI is required in the API .env file.',
  ))

  assert.equal(result.status, 503)
  assert.deepEqual(result.body, {
    error: 'DATABASE_NOT_CONFIGURED',
    message: 'MONGODB_URI is required in the API .env file.',
  })
})

test('database connection responses are actionable and do not include a connection string', () => {
  const originalError = console.error
  console.error = () => {}
  try {
    const result = safeErrorResponse(new DatabaseConnectionError())
    assert.equal(result.status, 503)
    assert.deepEqual(result.body, {
      error: 'DATABASE_UNAVAILABLE',
      message: 'MongoDB is unavailable. Verify MONGODB_URI in the API .env file and check database network access.',
    })
  } finally {
    console.error = originalError
  }
})

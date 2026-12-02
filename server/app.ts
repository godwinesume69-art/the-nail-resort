import express, { type ErrorRequestHandler } from 'express'
import adminRouter from './routes/admin.js'
import availabilityRouter from './routes/availability.js'
import bookingsRouter from './routes/bookings.js'
import menuRouter from './routes/menu.js'
import homepageRouter from './routes/homepage.js'
import { safeErrorResponse } from './errors.js'
import { createRateLimiter } from './middleware/rateLimit.js'

const app = express()
const allowedOrigins = (process.env.ALLOWED_ORIGINS ?? '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean)

function isAllowedOrigin(origin: string, host: string | undefined) {
  if (allowedOrigins.length > 0) return allowedOrigins.includes(origin)
  try {
    return new URL(origin).host === host
  } catch {
    return false
  }
}

app.disable('x-powered-by')
app.use((request, response, next) => {
  response.setHeader('X-Content-Type-Options', 'nosniff')
  response.setHeader('X-Frame-Options', 'DENY')
  response.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
  response.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
  response.setHeader('Cache-Control', 'no-store')

  const origin = request.get('origin')
  if (origin) {
    if (!isAllowedOrigin(origin, request.get('host'))) {
      response.status(403).json({ error: 'ORIGIN_NOT_ALLOWED', message: 'This request origin is not allowed.' })
      return
    }
    response.setHeader('Access-Control-Allow-Origin', origin)
    response.setHeader('Access-Control-Allow-Credentials', 'true')
    response.setHeader('Vary', 'Origin')
  }

  if (request.method === 'OPTIONS') {
    response.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS')
    response.setHeader('Access-Control-Allow-Headers', 'Content-Type')
    response.status(204).end()
    return
  }
  next()
})

app.use(express.json({ limit: '32kb', strict: true }))
app.get('/api/health', (_request, response) => response.json({ status: 'ok' }))
app.use('/api/availability', availabilityRouter)
app.use('/api/homepage', homepageRouter)
app.use('/api/menu', menuRouter)
app.use('/api/bookings', createRateLimiter({
  limit: 20,
  windowMs: 60_000,
  message: 'Too many booking requests. Please wait and try again.',
}), bookingsRouter)
app.use('/api/admin', adminRouter)

app.use('/api', (_request, response) => {
  response.status(404).json({ error: 'NOT_FOUND', message: 'This API route does not exist.' })
})

const errorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
  if (error instanceof SyntaxError && 'body' in error) {
    response.status(400).json({ error: 'INVALID_JSON', message: 'The request could not be read.' })
    return
  }
  const result = safeErrorResponse(error)
  response.status(result.status).json(result.body)
}
app.use(errorHandler)

export default app

import type { RequestHandler } from 'express'

export function createRateLimiter(options: { limit: number; windowMs: number; message: string }): RequestHandler {
  const clients = new Map<string, { count: number; resetAt: number }>()

  return (request, response, next) => {
    const now = Date.now()
    for (const [key, record] of clients) {
      if (record.resetAt <= now) clients.delete(key)
    }

    const key = request.socket.remoteAddress ?? 'unknown'
    const record = clients.get(key)
    if (record && record.resetAt > now && record.count >= options.limit) {
      response.setHeader('Retry-After', Math.ceil((record.resetAt - now) / 1000))
      response.status(429).json({ error: 'TOO_MANY_REQUESTS', message: options.message })
      return
    }

    if (!record || record.resetAt <= now) {
      clients.set(key, { count: 1, resetAt: now + options.windowMs })
    } else {
      record.count += 1
    }
    next()
  }
}

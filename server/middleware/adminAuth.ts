import type { Request, RequestHandler, Response } from 'express'
import jwt from 'jsonwebtoken'
import { getAdminConfiguration } from '../config/environment.js'

const ADMIN_COOKIE = 'tns_admin_token'
const TOKEN_LIFETIME_MS = 8 * 60 * 60 * 1000
const LOGIN_WINDOW_MS = 15 * 60 * 1000
const MAX_LOGIN_ATTEMPTS = 8
const loginAttempts = new Map<string, { count: number; resetAt: number }>()

function getClientKey(request: Request) {
  return request.socket.remoteAddress ?? 'unknown'
}

export const limitAdminLogin: RequestHandler = (request, response, next) => {
  const now = Date.now()
  for (const [key, attempts] of loginAttempts) {
    if (attempts.resetAt <= now) loginAttempts.delete(key)
  }
  const clientKey = getClientKey(request)
  const attempts = loginAttempts.get(clientKey)
  if (attempts && attempts.resetAt > now && attempts.count >= MAX_LOGIN_ATTEMPTS) {
    response.status(429).json({
      error: 'TOO_MANY_LOGIN_ATTEMPTS',
      message: 'Too many sign-in attempts. Please wait and try again.',
    })
    return
  }

  if (!attempts || attempts.resetAt <= now) {
    loginAttempts.set(clientKey, { count: 1, resetAt: now + LOGIN_WINDOW_MS })
  } else {
    attempts.count += 1
  }
  next()
}

export function clearAdminLoginAttempts(request: Request) {
  loginAttempts.delete(getClientKey(request))
}

export function setAdminCookie(response: Response, token: string) {
  response.cookie(ADMIN_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/api/admin',
    maxAge: TOKEN_LIFETIME_MS,
  })
}

export function clearAdminCookie(response: Response) {
  response.clearCookie(ADMIN_COOKIE, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/api/admin',
  })
}

function getCookieValue(request: Request, name: string) {
  const cookieHeader = request.headers.cookie
  if (!cookieHeader) return undefined

  const entry = cookieHeader.split(';').map((part) => part.trim()).find((part) => part.startsWith(`${name}=`))
  if (!entry) return undefined
  try {
    return decodeURIComponent(entry.slice(name.length + 1))
  } catch {
    return undefined
  }
}

export const requireAdmin: RequestHandler = (request, response, next) => {
  const token = getCookieValue(request, ADMIN_COOKIE)
  if (!token) {
    response.status(401).json({ error: 'UNAUTHORIZED', message: 'Please sign in to continue.' })
    return
  }

  try {
    const configuration = getAdminConfiguration()
    const payload = jwt.verify(token, configuration.jwtSecret, {
      algorithms: ['HS256'],
      issuer: 'the-nail-sort-api',
      audience: 'the-nail-sort-admin',
    })
    if (
      typeof payload === 'string' ||
      payload.sub !== configuration.email ||
      payload.role !== 'admin'
    ) {
      response.status(401).json({ error: 'UNAUTHORIZED', message: 'Please sign in to continue.' })
      return
    }
    next()
  } catch (error) {
    if (error instanceof Error && error.name === 'ConfigurationError') {
      next(error)
      return
    }
    response.status(401).json({ error: 'UNAUTHORIZED', message: 'Please sign in to continue.' })
  }
}

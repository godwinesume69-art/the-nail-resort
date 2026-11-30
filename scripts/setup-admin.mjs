import { randomBytes } from 'node:crypto'
import { createInterface } from 'node:readline/promises'
import { stdin, stdout } from 'node:process'
import bcrypt from 'bcryptjs'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const MIN_PASSWORD_LENGTH = 12
const BCRYPT_MAX_BYTES = 72

function releaseInput() {
  stdin.pause()
  stdin.unref()
  stdin.destroy()
}

async function promptEmail() {
  const prompt = createInterface({ input: stdin, output: stdout })
  try {
    const email = (await prompt.question('Admin email: ')).trim().toLowerCase()
    if (!EMAIL_PATTERN.test(email) || email.length > 254) {
      throw new Error('Enter a valid admin email address.')
    }
    return email
  } finally {
    prompt.close()
  }
}

function promptHidden(label) {
  if (!stdin.isTTY || typeof stdin.setRawMode !== 'function') {
    throw new Error('Run this setup command in an interactive terminal so the password can be entered without echo.')
  }

  return new Promise((resolve, reject) => {
    let value = ''
    let settled = false
    const previousEncoding = stdin.readableEncoding
    const previousRawMode = stdin.isRaw

    const cleanup = () => {
      stdin.removeListener('data', handleInput)
      stdin.setRawMode(previousRawMode)
      stdin.pause()
      if (previousEncoding) stdin.setEncoding(previousEncoding)
      stdout.write('\n')
    }

    const finish = (error) => {
      if (settled) return
      settled = true
      cleanup()
      const result = value
      value = ''
      if (error) reject(error)
      else resolve(result)
    }

    const handleInput = (chunk) => {
      for (const character of String(chunk)) {
        if (character === '\u0003' || character === '\u0004') {
          value = ''
          finish(new Error('Admin setup cancelled.'))
          return
        }
        if (character === '\r' || character === '\n') {
          finish()
          return
        }
        if (character === '\u007f' || character === '\b') {
          value = Array.from(value).slice(0, -1).join('')
          continue
        }
        if (character >= ' ') value += character
      }
    }

    stdin.setEncoding('utf8')
    stdin.setRawMode(true)
    stdin.resume()
    stdin.on('data', handleInput)
    stdout.write(label)
  })
}

async function main() {
  if (!stdin.isTTY || typeof stdin.setRawMode !== 'function') {
    throw new Error('Run this setup command in an interactive terminal so the password can be entered without echo.')
  }

  const email = await promptEmail()
  let password = await promptHidden('Admin password (hidden): ')
  let confirmation = await promptHidden('Confirm password (hidden): ')

  if (password !== confirmation) {
    password = ''
    confirmation = ''
    throw new Error('The passwords did not match. Run the setup command again.')
  }

  if (Array.from(password).length < MIN_PASSWORD_LENGTH) {
    password = ''
    confirmation = ''
    throw new Error(`Use a password with at least ${MIN_PASSWORD_LENGTH} characters.`)
  }

  if (Buffer.byteLength(password, 'utf8') > BCRYPT_MAX_BYTES) {
    password = ''
    confirmation = ''
    throw new Error('Use a password no longer than 72 UTF-8 bytes for bcrypt.')
  }

  const passwordHash = await bcrypt.hash(password, 12)
  password = ''
  confirmation = ''
  const jwtSecret = randomBytes(32).toString('base64url')

  stdout.write([
    '',
    'Add these generated values to your local .env file (not .env.example):',
    `ADMIN_EMAIL=${email}`,
    `ADMIN_PASSWORD_HASH=${passwordHash}`,
    `JWT_SECRET=${jwtSecret}`,
    '',
    'The plaintext password was not saved. Restart the API after updating .env.',
    '',
  ].join('\n'))
  releaseInput()
}

main().catch((error) => {
  stdout.write(`\n${error instanceof Error ? error.message : 'Admin setup failed.'}\n`)
  releaseInput()
  process.exitCode = 1
})

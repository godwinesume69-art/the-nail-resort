import 'dotenv/config'
import app from './app.js'

const port = Number(process.env.PORT ?? process.env.API_PORT ?? 3001)
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT or API_PORT must be an integer from 1 to 65535. It defaults to 3001.')
}

app.listen(port, '0.0.0.0', () => {
  console.log(`THE NAIL RESORT API listening on port ${port}`)
})

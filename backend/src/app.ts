import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import morgan from 'morgan'
import { successResponse } from './utils/apiResponse'
import { errorMiddleware } from './middleware/error.middleware'

const app = express()

app.use(helmet())
app.use(cors({ origin: process.env.FRONTEND_URL || 'http://localhost:3000', credentials: true }))
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'))
}
app.use(express.json())

app.get('/health', (_req, res) => {
  res.json(successResponse({ status: 'ok' }))
})

app.use(errorMiddleware)

export default app

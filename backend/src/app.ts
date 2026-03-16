import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import morgan from 'morgan'
import { env } from './config/env'
import { successResponse } from './utils/apiResponse'
import { errorMiddleware } from './middleware/error.middleware'
import authRouter from './modules/auth/auth.router'

const app = express()

app.use(helmet())
app.use(cors({ origin: env.FRONTEND_URL, credentials: true }))
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'))
}
app.use(express.json())

app.get('/health', (_req, res) => {
  res.json(successResponse({ status: 'ok' }))
})

app.use('/api/auth', authRouter)

app.use(errorMiddleware)

export default app

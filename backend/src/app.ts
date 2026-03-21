import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import morgan from 'morgan'
import { env } from './config/env'
import { successResponse } from './utils/apiResponse'
import { errorMiddleware } from './middleware/error.middleware'
import authRouter from './modules/auth/auth.router'
import tasksRouter from './modules/tasks/tasks.router'
import categoriesRouter from './modules/categories/categories.router'
import streaksRouter from './modules/streaks/streaks.router'
import goalsRouter from './modules/goals/goals.router'
import remindersRouter from './modules/reminders/reminders.router'
import notificationsRouter from './modules/notifications/notifications.router'
import analyticsRouter from './modules/analytics/analytics.router'
import habitsRouter from './modules/habits/habits.router'
import cronRouter from './modules/cron/cron.router'
import medicinesRouter from './modules/medicines/medicines.router'
import gamificationRouter from './modules/gamification/gamification.router'
import { caregiversRouter } from './modules/caregivers/caregivers.router'
import { projectInvitesRouter } from './modules/projects/project-invites.router'
import { projectsRouter } from './modules/projects/projects.router'

const app = express()

app.use(helmet())
const allowedOrigins = env.FRONTEND_URL.split(',').map((o) => o.trim())
app.use(cors({ origin: allowedOrigins, credentials: true }))
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'))
}
app.use(express.json())

app.get('/health', (_req, res) => {
  res.json(successResponse({ status: 'ok' }))
})

app.use('/api/auth', authRouter)
app.use('/api/tasks', tasksRouter)
app.use('/api/categories', categoriesRouter)
app.use('/api/streaks', streaksRouter)
app.use('/api/goals', goalsRouter)
app.use('/api/reminders', remindersRouter)
app.use('/api/notifications', notificationsRouter)
app.use('/api/analytics', analyticsRouter)
app.use('/api/habits', habitsRouter)
app.use('/api/cron', cronRouter)
app.use('/api/medicines', medicinesRouter)
app.use('/api/gamification', gamificationRouter)
app.use('/api/caregivers', caregiversRouter)
app.use('/api/project-invites', projectInvitesRouter)
app.use('/api/projects', projectsRouter)

app.use(errorMiddleware)

export default app

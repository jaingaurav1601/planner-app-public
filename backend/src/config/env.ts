import { z } from 'zod'
import dotenv from 'dotenv'
dotenv.config()

const envSchema = z.object({
  DATABASE_URL: z.string().default('postgresql://postgres:password@localhost:5432/plannerdb'),
  JWT_ACCESS_SECRET: z.string().min(8).default('dev-access-secret-at-least-32-chars-long'),
  JWT_REFRESH_SECRET: z.string().min(8).default('dev-refresh-secret-at-least-32-chars-long'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().optional(),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  SMTP_FROM: z.string().optional(),
  PORT: z.coerce.number().default(4000),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  FRONTEND_URL: z.string().default('http://localhost:3000'),
})

export const env = envSchema.parse(process.env)

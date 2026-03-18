import { z } from 'zod'
import dotenv from 'dotenv'
dotenv.config()

const envSchema = z.object({
  DATABASE_URL: z.string().url(),
  JWT_ACCESS_SECRET: z.string().min(32).default(
    process.env.NODE_ENV === 'production' ? (undefined as unknown as string) : 'dev-access-secret-that-is-32chars-ok!!'
  ),
  JWT_REFRESH_SECRET: z.string().min(32).default(
    process.env.NODE_ENV === 'production' ? (undefined as unknown as string) : 'dev-refresh-secret-that-is-32chars-ok!!'
  ),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
  RESEND_API_KEY: z.string().min(1).default(
    process.env.NODE_ENV === 'production' ? (undefined as unknown as string) : 'dev-resend-key-placeholder'
  ),
  RESEND_FROM_EMAIL: z.string().email().default('planner@verification.snapbooks.co.in'),
  PORT: z.coerce.number().default(4000),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  FRONTEND_URL: z.string().default('http://localhost:3000'),
})

export const env = envSchema.parse(process.env)

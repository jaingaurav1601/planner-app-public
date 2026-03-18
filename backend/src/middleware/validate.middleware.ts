import { Request, Response, NextFunction } from 'express'
import { ZodSchema } from 'zod'
import { AppError } from '../utils/errors'

export function validate(schema: ZodSchema, target: 'body' | 'query' = 'body') {
  return (req: Request, _res: Response, next: NextFunction) => {
    const result = schema.safeParse(target === 'query' ? req.query : req.body)
    if (!result.success) {
      throw new AppError('Validation failed', 400, result.error.issues)
    }
    if (target === 'query') {
      Object.assign(req.query, result.data)
    } else {
      req.body = result.data
    }
    next()
  }
}

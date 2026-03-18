import { Request, Response, NextFunction } from 'express'
import { AppError } from '../utils/errors'
import { errorResponse } from '../utils/apiResponse'
import { logger } from '../utils/logger'

export const errorMiddleware = (
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
): void => {
  if (err instanceof AppError) {
    res.status(err.statusCode).json(errorResponse(err.message, err.errors))
    return
  }
  logger.error('server', 'Unhandled error', err)
  res.status(500).json(errorResponse('Internal server error'))
}

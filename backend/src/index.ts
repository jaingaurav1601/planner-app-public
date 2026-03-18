import app from './app'
import { env } from './config/env'
import { logger } from './utils/logger'

app.listen(env.PORT, () => {
  logger.info('server', `Server running on port ${env.PORT}`)
})

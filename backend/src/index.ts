import app from './app'
import { env } from './config/env'
import { startScheduler } from './jobs/scheduler'

app.listen(env.PORT, () => {
  console.log(`Server running on port ${env.PORT}`)
})

startScheduler()

export const logger = {
  info: (context: string, message: string, data?: unknown): void => {
    if (data !== undefined) {
      console.log(`[${context}] ${message}`, data)
    } else {
      console.log(`[${context}] ${message}`)
    }
  },
  error: (context: string, message: string, err?: unknown): void => {
    const detail = err instanceof Error ? err.message : err
    console.error(`[${context}] ${message}`, ...(detail !== undefined ? [detail] : []))
  },
}

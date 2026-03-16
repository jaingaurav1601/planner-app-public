export class AppError extends Error {
  constructor(
    public message: string,
    public statusCode: number,
    public errors?: unknown
  ) {
    super(message)
    Object.setPrototypeOf(this, AppError.prototype)
    this.name = 'AppError'
  }
}

export const successResponse = (data: unknown, message = 'Success') => ({
  success: true,
  data,
  message,
})

export const errorResponse = (message: string, errors?: unknown) => ({
  success: false,
  message,
  errors,
})

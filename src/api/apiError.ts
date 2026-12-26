export class ApiError extends Error {
  code?: string
  status?: number

  constructor(
    message: string,
    options?: {
      code?: string
      status?: number
    },
  ) {
    super(message)
    this.name = "ApiError"
    this.code = options?.code
    this.status = options?.status
  }
}

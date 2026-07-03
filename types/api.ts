export interface ApiResponse<T = null> {
  success: boolean
  status:  number
  message: string
  data?:   T
  error?:  string
}

export function ok<T>(data: T, message = 'OK', status = 200): ApiResponse<T> {
  return { success: true, status, message, data }
}

export function fail(
  message: string,
  status  = 500,
  error?:  string
): ApiResponse<never> {
  return { success: false, status, message, error }
}

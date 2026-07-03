export type AuthProvider = 'credentials' | 'google' | 'github'

export interface User {
  id:         string
  name:       string
  email:      string
  provider:   AuthProvider
  isVerified: boolean
  createdAt:  string
}

// Shape available in session (subset of User — no sensitive fields)
export interface SessionUser {
  id:         string
  name:       string
  email:      string
  isVerified: boolean
}

import { z } from 'zod'

export const RegisterSchema = z.object({
  name:     z.string().min(2, 'Name must be at least 2 characters').max(50),
  email:    z.string().email('Invalid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters').max(100)
})

export const LoginSchema = z.object({
  email:    z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required')
})

export const VerifyEmailSchema = z.object({
  code: z.string().length(6, 'Code must be exactly 6 digits')
})

export type RegisterInput     = z.infer<typeof RegisterSchema>
export type LoginInput        = z.infer<typeof LoginSchema>
export type VerifyEmailInput  = z.infer<typeof VerifyEmailSchema>

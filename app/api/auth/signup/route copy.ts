// import { logger } from '@/lib/logger'
// import { RegisterSchema }      from '@/lib/schemas/user.schema'
// import { getUserByEmail, createUser } from '@/lib/user'
// import { hashPassword }          from '@/lib/crypto'
// import { sendVerificationEmail } from '@/lib/mailer'
// import { ok, fail }              from '@/types/api'

// export async function POST(req: Request) {
//   try {
//     const body   = await req.json()
//     const parsed = RegisterSchema.safeParse(body)

//     if (!parsed.success) {
//       return Response.json(
//         fail('Validation failed', 400, parsed.error.issues[0]?.message),
//         { status: 400 }
//       )
//     }

//     const { name, email, password } = parsed.data

//     const existing = await getUserByEmail(email)
//     if (existing) {
//       return Response.json(fail('Email already registered', 409), { status: 409 })
//     }

//     const hashed     = await hashPassword(password)
//     const verifyCode = Math.floor(100000 + Math.random() * 900000).toString()

//     await createUser({ name, email, password: hashed, verifyCode })
//     await sendVerificationEmail(email, name, verifyCode)

//     return Response.json(
//       ok({ email }, 'Account created — check your email for the verification code', 201),
//       { status: 201 }
//     )
//   } catch (err) {
//     logger.error({ err: err }, '[signup]')
//     return Response.json(fail('Internal server error', 500), { status: 500 })
//   }
// }

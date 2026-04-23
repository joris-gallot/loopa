import { z } from 'zod'

const envSchema = z.object({
  GRAPHHOPPER_URL: z.string().url(),
  PORT: z.coerce.number().int().positive(),
  ALLOWED_ORIGIN: z.string().url(),
})

const parsed = envSchema.safeParse(process.env)

if (!parsed.success) {
  console.error('Invalid environment variables:')
  console.error(parsed.error.flatten().fieldErrors)
  process.exit(1)
}

export const env = parsed.data

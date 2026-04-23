import { z } from 'zod'

const schema = z.object({
  VITE_API_URL: z.string().url(),
  VITE_MAPTILER_API_KEY: z.string().min(1),
})

const parsed = schema.safeParse(import.meta.env)

if (!parsed.success) {
  console.error('Invalid environment variables:', parsed.error.flatten().fieldErrors)
  throw new Error('Invalid environment variables')
}

export const env = parsed.data

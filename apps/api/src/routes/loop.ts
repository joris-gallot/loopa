import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { z } from 'zod'
import { generateLoop } from '../services/graphhopper.js'

const bodySchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  distanceMeters: z.number().int().min(500).max(100_000),
})

export const loopRoute = new Hono().post(
  '/',
  zValidator('json', bodySchema),
  async (c) => {
    const input = c.req.valid('json')
    try {
      const result = await generateLoop(input)
      return c.json(result)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error'
      return c.json({ error: message }, 502)
    }
  },
)

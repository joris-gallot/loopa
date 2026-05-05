import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { z } from 'zod'
import { findPoisAlongRoute } from '../services/wikipedia.js'

const bodySchema = z.object({
  geometry: z.object({
    type: z.literal('LineString'),
    coordinates: z.array(z.tuple([z.number(), z.number()])).min(2),
  }),
})

export const poisRoute = new Hono().post('/', zValidator('json', bodySchema), async (c) => {
  const { geometry } = c.req.valid('json')
  try {
    const pois = await findPoisAlongRoute(geometry)
    return c.json({ pois })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error'
    return c.json({ error: message }, 502)
  }
})

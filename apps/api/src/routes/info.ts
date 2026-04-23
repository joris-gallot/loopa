import { Hono } from 'hono'
import { fetchBbox } from '../services/graphhopper.js'

export const infoRoute = new Hono().get('/', async (c) => {
  try {
    const bbox = await fetchBbox()
    return c.json({ bbox })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error'
    return c.json({ error: message }, 502)
  }
})

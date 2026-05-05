import { serve } from '@hono/node-server'
import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { env } from './lib/env.js'
import { loopRoute } from './routes/loop.js'
import { poisRoute } from './routes/pois.js'

const app = new Hono()

app.use('*', cors({ origin: env.ALLOWED_ORIGIN }))
app.get('/health', (c) => c.json({ ok: true }))
app.route('/loop', loopRoute)
app.route('/pois', poisRoute)

serve({ fetch: app.fetch, port: env.PORT }, (info) => {
  console.log(`Loopa API listening on http://localhost:${info.port}`)
})

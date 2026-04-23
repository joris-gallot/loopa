import { serve } from '@hono/node-server'
import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { env } from './lib/env.js'
import { infoRoute } from './routes/info.js'
import { loopRoute } from './routes/loop.js'

const app = new Hono()

app.use('*', cors({ origin: env.ALLOWED_ORIGIN }))
app.get('/health', (c) => c.json({ ok: true }))
app.route('/info', infoRoute)
app.route('/loop', loopRoute)

serve({ fetch: app.fetch, port: env.PORT }, (info) => {
  console.log(`Loopa API listening on http://localhost:${info.port}`)
})

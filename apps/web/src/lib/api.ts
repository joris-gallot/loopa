import { env } from './env'

export type LoopGeometry = {
  type: 'LineString'
  coordinates: [number, number][]
}

export type LoopCandidate = {
  id: number
  geometry: LoopGeometry
  distanceMeters: number
  durationSeconds: number
}

export type LoopResult = {
  candidates: LoopCandidate[]
}

export type Bbox = [number, number, number, number]

export async function fetchInfo(): Promise<{ bbox: Bbox }> {
  const res = await fetch(`${env.VITE_API_URL}/info`)
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`)
  }
  return (await res.json()) as { bbox: Bbox }
}

export async function generateLoop(input: {
  lat: number
  lng: number
  distanceMeters: number
}): Promise<LoopResult> {
  const res = await fetch(`${env.VITE_API_URL}/loop`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  })
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string }
    throw new Error(body.error ?? `HTTP ${res.status}`)
  }
  return (await res.json()) as LoopResult
}

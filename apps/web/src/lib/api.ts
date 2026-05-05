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

export type Poi = {
  id: number
  title: string
  summary: string | null
  thumbnail: { url: string; width: number; height: number } | null
  lat: number
  lng: number
  url: string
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

export async function fetchPois(geometry: LoopGeometry): Promise<Poi[]> {
  const res = await fetch(`${env.VITE_API_URL}/pois`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ geometry }),
  })
  if (!res.ok) return []
  const data = (await res.json()) as { pois?: Poi[] }
  return data.pois ?? []
}

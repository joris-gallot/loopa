import { env } from '../lib/env.js'

type LineString = { type: 'LineString'; coordinates: [number, number][] }

type GraphHopperResponse = {
  paths?: Array<{
    points: LineString
    distance: number
    time: number
  }>
  message?: string
}

export type LoopResult = {
  geometry: LineString
  distanceMeters: number
  durationSeconds: number
  candidatesEvaluated: number
}

type FetchArgs = {
  lat: number
  lng: number
  distanceMeters: number
  seed: number
}

async function fetchCandidate({ lat, lng, distanceMeters, seed }: FetchArgs) {
  const url = new URL(`${env.GRAPHHOPPER_URL}/route`)
  url.searchParams.set('point', `${lat},${lng}`)
  url.searchParams.set('profile', 'foot')
  url.searchParams.set('algorithm', 'round_trip')
  url.searchParams.set('round_trip.distance', distanceMeters.toString())
  url.searchParams.set('round_trip.seed', seed.toString())
  url.searchParams.set('points_encoded', 'false')

  const res = await fetch(url)
  const data = (await res.json()) as GraphHopperResponse
  if (!res.ok) {
    console.warn(`[graphhopper] ${res.status}: ${data.message ?? 'unknown error'}`)
    return null
  }
  const path = data.paths?.[0]
  if (!path) return null
  return {
    geometry: path.points,
    distanceMeters: path.distance,
    durationSeconds: path.time / 1000,
    seed,
  }
}

export type Bbox = [number, number, number, number]

export async function fetchBbox(): Promise<Bbox> {
  const url = new URL(`${env.GRAPHHOPPER_URL}/info`)
  const res = await fetch(url)
  if (!res.ok) {
    throw new Error(`GraphHopper /info failed: ${res.status}`)
  }
  const data = (await res.json()) as { bbox?: Bbox }
  if (!data.bbox || data.bbox.length !== 4) {
    throw new Error('GraphHopper /info did not return a bbox')
  }
  return data.bbox
}

export async function generateLoop({
  lat,
  lng,
  distanceMeters,
  candidateCount = 4,
}: {
  lat: number
  lng: number
  distanceMeters: number
  candidateCount?: number
}): Promise<LoopResult> {
  const seeds = Array.from({ length: candidateCount }, (_, i) => i + 1)
  const results = await Promise.all(
    seeds.map((seed) => fetchCandidate({ lat, lng, distanceMeters, seed })),
  )
  const candidates = results.filter((c): c is NonNullable<typeof c> => c !== null)

  if (candidates.length === 0) {
    throw new Error('GraphHopper returned no valid round-trip candidate')
  }

  const best = candidates.reduce((a, b) =>
    Math.abs(a.distanceMeters - distanceMeters) <= Math.abs(b.distanceMeters - distanceMeters) ? a : b,
  )

  return {
    geometry: best.geometry,
    distanceMeters: best.distanceMeters,
    durationSeconds: best.durationSeconds,
    candidatesEvaluated: candidates.length,
  }
}

const WIKI_API = 'https://fr.wikipedia.org/w/api.php'
const USER_AGENT = 'Loopa-POC/0.1'

export type Poi = {
  id: number
  title: string
  summary: string | null
  thumbnail: { url: string; width: number; height: number } | null
  lat: number
  lng: number
  url: string
}

type WikiPage = {
  pageid: number
  title: string
  thumbnail?: { source: string; width: number; height: number }
  coordinates?: Array<{ lat: number; lon: number; primary?: '' }>
  extract?: string
}

type LineString = { type: 'LineString'; coordinates: [number, number][] }

function haversine(a: [number, number], b: [number, number]): number {
  const R = 6371000
  const toRad = (d: number) => (d * Math.PI) / 180
  const [lng1, lat1] = a
  const [lng2, lat2] = b
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

function sampleRoute(coords: [number, number][], n: number): [number, number][] {
  if (coords.length < 2) return coords.slice()
  const cum: number[] = [0]
  for (let i = 1; i < coords.length; i++) {
    cum.push(cum[i - 1]! + haversine(coords[i - 1]!, coords[i]!))
  }
  const total = cum[cum.length - 1]!
  const samples: [number, number][] = []
  for (let i = 0; i < n; i++) {
    const target = (total * i) / n
    let j = 1
    while (j < cum.length && cum[j]! < target) j++
    const prev = cum[j - 1]!
    const next = cum[j]!
    const t = next === prev ? 0 : (target - prev) / (next - prev)
    const [lng1, lat1] = coords[j - 1]!
    const [lng2, lat2] = coords[j]!
    samples.push([lng1 + t * (lng2 - lng1), lat1 + t * (lat2 - lat1)])
  }
  return samples
}

async function fetchNearby(lat: number, lng: number, radius: number): Promise<WikiPage[]> {
  const url = new URL(WIKI_API)
  url.searchParams.set('action', 'query')
  url.searchParams.set('format', 'json')
  url.searchParams.set('formatversion', '2')
  url.searchParams.set('generator', 'geosearch')
  url.searchParams.set('ggscoord', `${lat}|${lng}`)
  url.searchParams.set('ggsradius', radius.toString())
  url.searchParams.set('ggslimit', '5')
  url.searchParams.set('prop', 'pageimages|coordinates|extracts')
  url.searchParams.set('pithumbsize', '400')
  url.searchParams.set('exintro', '1')
  url.searchParams.set('explaintext', '1')
  url.searchParams.set('exsentences', '2')

  const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT } })
  if (!res.ok) return []
  const data = (await res.json()) as { query?: { pages?: WikiPage[] } }
  return data.query?.pages ?? []
}

export async function findPoisAlongRoute(geometry: LineString, max = 8): Promise<Poi[]> {
  const coords = geometry.coordinates
  if (coords.length < 2) return []

  const totalLen = coords
    .slice(1)
    .reduce((acc, c, i) => acc + haversine(coords[i]!, c), 0)
  const sampleCount = Math.max(6, Math.min(15, Math.round(totalLen / 2000)))
  const radius = Math.min(1000, Math.max(400, Math.round(totalLen / (2 * sampleCount))))

  const samples = sampleRoute(coords, sampleCount)
  const batches = await Promise.all(samples.map(([lng, lat]) => fetchNearby(lat, lng, radius)))

  const seen = new Set<number>()
  const pois: Poi[] = []
  for (const batch of batches) {
    for (const p of batch) {
      if (seen.has(p.pageid)) continue
      if (!p.thumbnail) continue
      const coord = p.coordinates?.[0]
      if (!coord) continue
      seen.add(p.pageid)
      pois.push({
        id: p.pageid,
        title: p.title,
        summary: p.extract ?? null,
        thumbnail: {
          url: p.thumbnail.source,
          width: p.thumbnail.width,
          height: p.thumbnail.height,
        },
        lat: coord.lat,
        lng: coord.lon,
        url: `https://fr.wikipedia.org/?curid=${p.pageid}`,
      })
    }
  }

  return pois.slice(0, max)
}

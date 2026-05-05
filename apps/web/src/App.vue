<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import LoopMap from '@/components/LoopMap.vue'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Slider } from '@/components/ui/slider'
import { fetchPois, generateLoop, type LoopCandidate, type LoopGeometry, type Poi } from '@/lib/api'

const start = ref<{ lat: number; lng: number } | null>(null)
const distance = ref<number[]>([5000])
const loading = ref(false)
const candidates = ref<LoopCandidate[]>([])
const selectedId = ref<number | null>(null)
const pois = ref<Poi[]>([])
const poisLoading = ref(false)
const focusedPoiId = ref<number | null>(null)
const error = ref<string | null>(null)

const distanceLabel = computed(() => formatKm(distance.value[0] ?? 0))

const selected = computed(
  () => candidates.value.find((c) => c.id === selectedId.value) ?? null,
)

const selectedIndex = computed(() =>
  candidates.value.findIndex((c) => c.id === selectedId.value),
)

const googleMapsUrl = computed(() => (selected.value ? buildGoogleMapsUrl(selected.value.geometry) : ''))

function onPick(point: { lat: number; lng: number }) {
  start.value = point
  candidates.value = []
  selectedId.value = null
  pois.value = []
  focusedPoiId.value = null
  error.value = null
}

async function onGenerate() {
  const s = start.value
  const d = distance.value[0]
  if (!s || !d) return
  loading.value = true
  error.value = null
  candidates.value = []
  selectedId.value = null
  pois.value = []
  focusedPoiId.value = null
  try {
    const result = await generateLoop({ lat: s.lat, lng: s.lng, distanceMeters: d })
    candidates.value = result.candidates
    selectedId.value = result.candidates[0]?.id ?? null
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'Unknown error'
  } finally {
    loading.value = false
  }
}

let poiRequestId = 0
watch(selected, async (loop) => {
  pois.value = []
  focusedPoiId.value = null
  if (!loop) return
  const myId = ++poiRequestId
  poisLoading.value = true
  try {
    const result = await fetchPois(loop.geometry)
    if (myId === poiRequestId) pois.value = result
  } finally {
    if (myId === poiRequestId) poisLoading.value = false
  }
})

const poiListEls = ref<Record<number, HTMLElement>>({})

function onPoiMarkerClick(id: number) {
  focusedPoiId.value = id
  nextTick(() => {
    poiListEls.value[id]?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  })
}

function formatKm(m: number) {
  return `${(m / 1000).toFixed(1)} km`
}

function buildGpx(loop: LoopCandidate, name: string): string {
  const points = loop.geometry.coordinates
    .map(([lng, lat]) => `      <trkpt lat="${lat}" lon="${lng}" />`)
    .join('\n')
  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Loopa" xmlns="http://www.topografix.com/GPX/1/1">
  <trk>
    <name>${name}</name>
    <trkseg>
${points}
    </trkseg>
  </trk>
</gpx>
`
}

function onExportGpx() {
  if (!selected.value) return
  const name = `Loopa loop ${selectedIndex.value + 1}`
  const gpx = buildGpx(selected.value, name)
  const blob = new Blob([gpx], { type: 'application/gpx+xml' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `loopa-loop-${selectedIndex.value + 1}.gpx`
  a.click()
  URL.revokeObjectURL(url)
}

function buildGoogleMapsUrl(geometry: LoopGeometry): string {
  const coords = geometry.coordinates
  if (coords.length < 2) return ''
  const first = coords[0]!
  const origin = `${first[1]},${first[0]}`
  const WAYPOINT_COUNT = 8
  const waypoints: string[] = []
  const step = (coords.length - 1) / (WAYPOINT_COUNT + 1)
  for (let i = 1; i <= WAYPOINT_COUNT; i++) {
    const idx = Math.round(i * step)
    const c = coords[idx]
    if (c) waypoints.push(`${c[1]},${c[0]}`)
  }
  const params = new URLSearchParams({
    api: '1',
    origin,
    destination: origin,
    travelmode: 'walking',
    waypoints: waypoints.join('|'),
  })
  return `https://www.google.com/maps/dir/?${params.toString()}`
}

function formatDuration(s: number) {
  const mins = Math.round(s / 60)
  if (mins < 60) return `${mins} min`
  const h = Math.floor(mins / 60)
  const rem = mins % 60
  return `${h} h ${rem.toString().padStart(2, '0')}`
}
</script>

<template>
  <div class="relative h-screen w-screen overflow-hidden">
    <LoopMap
      :start="start"
      :route="selected?.geometry ?? null"
      :pois="pois"
      :focused-poi-id="focusedPoiId"
      @pick="onPick"
      @poi-click="onPoiMarkerClick"
    />

    <Card class="absolute left-4 top-4 z-10 max-h-[calc(100vh-2rem)] w-90 overflow-hidden shadow-xl">
      <CardHeader>
        <CardTitle>Loopa</CardTitle>
      </CardHeader>
      <CardContent class="space-y-5 overflow-y-auto">
        <p class="text-sm text-muted-foreground">
          Click the map to choose your starting point, then generate loops.
        </p>

        <div class="space-y-2">
          <div class="flex items-center justify-between">
            <Label>Distance</Label>
            <span class="text-sm font-medium">{{ distanceLabel }}</span>
          </div>
          <Slider v-model="distance" :min="1000" :max="100000" :step="500" />
        </div>

        <Button class="w-full" :disabled="!start || loading" @click="onGenerate">
          {{ loading ? 'Generating…' : 'Generate loops' }}
        </Button>

        <p v-if="error" class="text-sm text-destructive">{{ error }}</p>

        <div v-if="candidates.length" class="space-y-2">
          <div class="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {{ candidates.length }} loops
          </div>
          <ul class="space-y-1.5">
            <li v-for="(c, i) in candidates" :key="c.id">
              <button
                type="button"
                class="flex w-full items-center justify-between rounded-md border px-3 py-2 text-left text-sm transition-colors hover:bg-accent"
                :class="
                  c.id === selectedId
                    ? 'border-primary bg-accent'
                    : 'border-border'
                "
                @click="selectedId = c.id"
              >
                <span class="font-medium">Loop {{ i + 1 }}</span>
                <span class="flex gap-3 text-muted-foreground">
                  <span>{{ formatKm(c.distanceMeters) }}</span>
                  <span>{{ formatDuration(c.durationSeconds) }}</span>
                </span>
              </button>
            </li>
          </ul>
        </div>

        <div v-if="selected" class="flex gap-2">
          <Button variant="outline" size="sm" class="flex-1" @click="onExportGpx">
            Export GPX
          </Button>
          <Button as-child variant="outline" size="sm" class="flex-1">
            <a :href="googleMapsUrl" target="_blank" rel="noopener noreferrer">
              Google Maps
            </a>
          </Button>
        </div>

        <div v-if="selected" class="space-y-2">
          <div class="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Along the way
          </div>
          <p v-if="poisLoading" class="text-sm text-muted-foreground">Looking for points of interest…</p>
          <p v-else-if="!pois.length" class="text-sm text-muted-foreground">
            No points of interest found on this loop.
          </p>
          <ul v-else class="space-y-2">
            <li
              v-for="poi in pois"
              :key="poi.id"
              :ref="(el) => {
                if (el) poiListEls[poi.id] = el as HTMLElement
                else delete poiListEls[poi.id]
              }"
            >
              <button
                type="button"
                class="flex w-full gap-3 rounded-md border p-2 text-left transition-colors hover:bg-accent"
                :class="
                  poi.id === focusedPoiId ? 'border-primary bg-accent' : 'border-border'
                "
                @click="focusedPoiId = poi.id"
              >
                <img
                  v-if="poi.thumbnail"
                  :src="poi.thumbnail.url"
                  :alt="poi.title"
                  class="h-16 w-16 flex-none rounded object-cover"
                  loading="lazy"
                />
                <div class="min-w-0 space-y-0.5">
                  <div class="truncate text-sm font-medium">{{ poi.title }}</div>
                  <div v-if="poi.summary" class="line-clamp-2 text-xs text-muted-foreground">
                    {{ poi.summary }}
                  </div>
                </div>
              </button>
            </li>
          </ul>
        </div>
      </CardContent>
    </Card>
  </div>
</template>

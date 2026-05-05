<script setup lang="ts">
import maplibregl, { type Map as MLMap, type Marker } from 'maplibre-gl'
import { onMounted, onUnmounted, ref, watch } from 'vue'
import 'maplibre-gl/dist/maplibre-gl.css'
import type { LoopGeometry, Poi } from '@/lib/api'
import { env } from '@/lib/env'

type PolygonOrMulti =
  | { type: 'Polygon'; coordinates: number[][][] }
  | { type: 'MultiPolygon'; coordinates: number[][][][] }

const props = defineProps<{
  start: { lat: number; lng: number } | null
  route: LoopGeometry | null
  pois: Poi[]
  focusedPoiId: number | null
}>()

const emit = defineEmits<{
  pick: [{ lat: number; lng: number }]
  poiClick: [number]
}>()

const container = ref<HTMLDivElement | null>(null)
let map: MLMap | null = null
let marker: Marker | null = null
let poiMarkers: Marker[] = []

const SOURCE_ID = 'loop-route'
const LAYER_ID = 'loop-route-line'
const ZONE_SOURCE_ID = 'zone'
const ZONE_MASK_LAYER_ID = 'zone-mask'
const ZONE_BORDER_LAYER_ID = 'zone-border'

onMounted(() => {
  if (!container.value) return
  map = new maplibregl.Map({
    container: container.value,
    style: `https://api.maptiler.com/maps/streets-v2/style.json?key=${env.VITE_MAPTILER_API_KEY}`,
    center: [4.8357, 45.764],
    zoom: 12,
  })
  map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right')
  map.on('click', (e) => {
    emit('pick', { lat: e.lngLat.lat, lng: e.lngLat.lng })
  })

  fetch('/rhone-alpes.geojson')
    .then((r) => r.json())
    .then((fc: { features: { geometry: PolygonOrMulti }[] }) => {
      const geom = fc.features[0]?.geometry
      if (!geom || !map) return
      if (map.isStyleLoaded()) {
        drawZone(geom)
      } else {
        map.once('load', () => drawZone(geom))
      }
    })
    .catch((err) => {
      console.warn('[loopa] could not load zone geojson:', err)
    })
})

function outerRings(geom: PolygonOrMulti): number[][][] {
  return geom.type === 'Polygon' ? [geom.coordinates[0]!] : geom.coordinates.map((p) => p[0]!)
}

function bboxOf(rings: number[][][]): [number, number, number, number] {
  let minLng = Infinity
  let minLat = Infinity
  let maxLng = -Infinity
  let maxLat = -Infinity
  for (const ring of rings) {
    for (const [lng, lat] of ring) {
      if (lng! < minLng) minLng = lng!
      if (lng! > maxLng) maxLng = lng!
      if (lat! < minLat) minLat = lat!
      if (lat! > maxLat) maxLat = lat!
    }
  }
  return [minLng, minLat, maxLng, maxLat]
}

function drawZone(geom: PolygonOrMulti) {
  if (!map) return
  const rings = outerRings(geom)
  const worldRing = [
    [-180, -85],
    [180, -85],
    [180, 85],
    [-180, 85],
    [-180, -85],
  ]
  const maskFeature = {
    type: 'Feature' as const,
    properties: {},
    geometry: {
      type: 'Polygon' as const,
      coordinates: [worldRing, ...rings],
    },
  }
  const borderFeature = {
    type: 'Feature' as const,
    properties: {},
    geometry: geom,
  }

  map.addSource(ZONE_SOURCE_ID, { type: 'geojson', data: maskFeature })
  map.addSource(`${ZONE_SOURCE_ID}-border`, { type: 'geojson', data: borderFeature })
  map.addLayer({
    id: ZONE_MASK_LAYER_ID,
    type: 'fill',
    source: ZONE_SOURCE_ID,
    paint: { 'fill-color': '#000', 'fill-opacity': 0.25 },
  })
  map.addLayer({
    id: ZONE_BORDER_LAYER_ID,
    type: 'line',
    source: `${ZONE_SOURCE_ID}-border`,
    paint: {
      'line-color': '#111',
      'line-width': 2,
      'line-dasharray': [3, 2],
    },
  })

  const [minLng, minLat, maxLng, maxLat] = bboxOf(rings)
  map.fitBounds(
    [
      [minLng, minLat],
      [maxLng, maxLat],
    ],
    { padding: 40, duration: 0 },
  )
}

onUnmounted(() => {
  map?.remove()
  map = null
})

watch(
  () => props.start,
  (start) => {
    if (!map) return
    if (!start) {
      marker?.remove()
      marker = null
      return
    }
    if (marker) {
      marker.setLngLat([start.lng, start.lat])
    } else {
      marker = new maplibregl.Marker({ color: '#111' })
        .setLngLat([start.lng, start.lat])
        .addTo(map)
    }
  },
)

function drawRoute(route: LoopGeometry | null) {
  if (!map) return
  if (!route) {
    if (map.getLayer(LAYER_ID)) map.removeLayer(LAYER_ID)
    if (map.getSource(SOURCE_ID)) map.removeSource(SOURCE_ID)
    return
  }
  const feature = {
    type: 'Feature' as const,
    geometry: route,
    properties: {},
  }
  const existing = map.getSource(SOURCE_ID) as maplibregl.GeoJSONSource | undefined
  if (existing) {
    existing.setData(feature)
  } else {
    map.addSource(SOURCE_ID, { type: 'geojson', data: feature })
    map.addLayer({
      id: LAYER_ID,
      type: 'line',
      source: SOURCE_ID,
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': '#111', 'line-width': 4 },
    })
  }
  const [first, ...rest] = route.coordinates
  if (!first) return
  const bounds = rest.reduce(
    (b, c) => b.extend(c as [number, number]),
    new maplibregl.LngLatBounds(first, first),
  )
  map.fitBounds(bounds, { padding: 80, duration: 500 })
}

watch(
  () => props.route,
  (route) => {
    if (!map) return
    if (map.isStyleLoaded()) {
      drawRoute(route)
    } else {
      map.once('load', () => drawRoute(route))
    }
  },
)

function buildPoiEl(poi: Poi, focused: boolean): HTMLDivElement {
  const wrapper = document.createElement('div')
  wrapper.className = 'poi-marker cursor-pointer'
  wrapper.title = poi.title
  const inner = document.createElement('div')
  inner.className = [
    'flex h-8 w-8 items-center justify-center rounded-full border-2 text-xs font-semibold shadow transition-transform',
    focused
      ? 'border-primary bg-primary text-primary-foreground scale-125'
      : 'border-white bg-orange-500 text-white hover:scale-110',
  ].join(' ')
  inner.textContent = '★'
  wrapper.appendChild(inner)
  wrapper.addEventListener('click', (e) => {
    e.stopPropagation()
    emit('poiClick', poi.id)
  })
  return wrapper
}

function renderPoiMarkers() {
  if (!map) return
  for (const m of poiMarkers) m.remove()
  poiMarkers = []
  for (const poi of props.pois) {
    const el = buildPoiEl(poi, poi.id === props.focusedPoiId)
    const m = new maplibregl.Marker({ element: el, anchor: 'center' })
      .setLngLat([poi.lng, poi.lat])
      .addTo(map)
    poiMarkers.push(m)
  }
}

watch(
  () => props.pois,
  () => renderPoiMarkers(),
)

watch(
  () => props.focusedPoiId,
  (id) => {
    renderPoiMarkers()
    if (!map || id == null) return
    const poi = props.pois.find((p) => p.id === id)
    if (poi) {
      map.flyTo({ center: [poi.lng, poi.lat], zoom: Math.max(map.getZoom(), 15), duration: 600 })
    }
  },
)
</script>

<template>
  <div ref="container" class="h-full w-full"></div>
</template>

<script setup lang="ts">
import maplibregl, { type Map as MLMap, type Marker } from 'maplibre-gl'
import { onMounted, onUnmounted, ref, watch } from 'vue'
import 'maplibre-gl/dist/maplibre-gl.css'
import { fetchInfo, type Bbox, type LoopGeometry } from '@/lib/api'
import { env } from '@/lib/env'

const props = defineProps<{
  start: { lat: number; lng: number } | null
  route: LoopGeometry | null
}>()

const emit = defineEmits<{
  pick: [{ lat: number; lng: number }]
}>()

const container = ref<HTMLDivElement | null>(null)
let map: MLMap | null = null
let marker: Marker | null = null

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

  fetchInfo()
    .then(({ bbox }) => {
      if (!map) return
      if (map.isStyleLoaded()) {
        drawZone(bbox)
      } else {
        map.once('load', () => drawZone(bbox))
      }
    })
    .catch((err) => {
      console.warn('[loopa] could not fetch routing zone:', err)
    })
})

function drawZone(bbox: Bbox) {
  if (!map) return
  const [minLng, minLat, maxLng, maxLat] = bbox
  const feature = {
    type: 'Feature' as const,
    properties: {},
    geometry: {
      type: 'Polygon' as const,
      coordinates: [
        [
          [-180, -85],
          [180, -85],
          [180, 85],
          [-180, 85],
          [-180, -85],
        ],
        [
          [minLng, minLat],
          [maxLng, minLat],
          [maxLng, maxLat],
          [minLng, maxLat],
          [minLng, minLat],
        ],
      ],
    },
  }
  map.addSource(ZONE_SOURCE_ID, { type: 'geojson', data: feature })
  map.addLayer({
    id: ZONE_MASK_LAYER_ID,
    type: 'fill',
    source: ZONE_SOURCE_ID,
    paint: { 'fill-color': '#000', 'fill-opacity': 0.25 },
  })
  map.addLayer({
    id: ZONE_BORDER_LAYER_ID,
    type: 'line',
    source: ZONE_SOURCE_ID,
    paint: {
      'line-color': '#111',
      'line-width': 2,
      'line-dasharray': [3, 2],
    },
  })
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
</script>

<template>
  <div ref="container" class="h-full w-full"></div>
</template>

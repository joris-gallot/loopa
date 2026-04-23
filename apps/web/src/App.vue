<script setup lang="ts">
import { computed, ref } from 'vue'
import LoopMap from '@/components/LoopMap.vue'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Slider } from '@/components/ui/slider'
import { generateLoop, type LoopCandidate } from '@/lib/api'

const start = ref<{ lat: number; lng: number } | null>(null)
const distance = ref<number[]>([5000])
const loading = ref(false)
const candidates = ref<LoopCandidate[]>([])
const selectedId = ref<number | null>(null)
const error = ref<string | null>(null)

const distanceLabel = computed(() => formatKm(distance.value[0] ?? 0))

const selected = computed(
  () => candidates.value.find((c) => c.id === selectedId.value) ?? null,
)

function onPick(point: { lat: number; lng: number }) {
  start.value = point
  candidates.value = []
  selectedId.value = null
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

function formatKm(m: number) {
  return `${(m / 1000).toFixed(1)} km`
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
    <LoopMap :start="start" :route="selected?.geometry ?? null" @pick="onPick" />

    <Card class="absolute left-4 top-4 z-10 w-90 shadow-xl">
      <CardHeader>
        <CardTitle>Loopa</CardTitle>
      </CardHeader>
      <CardContent class="space-y-5">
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
      </CardContent>
    </Card>
  </div>
</template>

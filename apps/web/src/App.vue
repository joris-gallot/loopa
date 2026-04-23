<script setup lang="ts">
import { computed, ref } from 'vue'
import LoopMap from '@/components/LoopMap.vue'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Slider } from '@/components/ui/slider'
import { generateLoop, type LoopResult } from '@/lib/api'

const start = ref<{ lat: number; lng: number } | null>(null)
const distance = ref<number[]>([5000])
const loading = ref(false)
const result = ref<LoopResult | null>(null)
const error = ref<string | null>(null)

const distanceLabel = computed(() => formatKm(distance.value[0] ?? 0))

function onPick(point: { lat: number; lng: number }) {
  start.value = point
  result.value = null
  error.value = null
}

async function onGenerate() {
  const s = start.value
  const d = distance.value[0]
  if (!s || !d) return
  loading.value = true
  error.value = null
  result.value = null
  try {
    result.value = await generateLoop({ lat: s.lat, lng: s.lng, distanceMeters: d })
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'Erreur inconnue'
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
    <LoopMap :start="start" :route="result?.geometry ?? null" @pick="onPick" />

    <Card class="absolute left-4 top-4 z-10 w-[340px] shadow-xl">
      <CardHeader>
        <CardTitle>Loopa</CardTitle>
      </CardHeader>
      <CardContent class="space-y-5">
        <p class="text-sm text-muted-foreground">
          Clique sur la carte pour choisir ton point de départ, puis génère une boucle.
        </p>

        <div class="space-y-2">
          <div class="flex items-center justify-between">
            <Label>Distance</Label>
            <span class="text-sm font-medium">{{ distanceLabel }}</span>
          </div>
          <Slider v-model="distance" :min="1000" :max="100000" :step="500" />
        </div>

        <Button class="w-full" :disabled="!start || loading" @click="onGenerate">
          {{ loading ? 'Génération…' : 'Générer une boucle' }}
        </Button>

        <p v-if="error" class="text-sm text-destructive">{{ error }}</p>

        <div v-if="result" class="space-y-1 rounded-md border p-3 text-sm">
          <div class="flex justify-between">
            <span class="text-muted-foreground">Distance réelle</span>
            <span class="font-medium">{{ formatKm(result.distanceMeters) }}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-muted-foreground">Durée estimée</span>
            <span class="font-medium">{{ formatDuration(result.durationSeconds) }}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-muted-foreground">Candidats évalués</span>
            <span class="font-medium">{{ result.candidatesEvaluated }}</span>
          </div>
        </div>
      </CardContent>
    </Card>
  </div>
</template>

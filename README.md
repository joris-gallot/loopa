# Loopa

POC web app that generates walking loops from a start point, parametrized by distance. Returns to the starting point.

**Stack**
- Web: Vue 3 + TypeScript + Tailwind + shadcn-vue, MapLibre map
- API: Hono (Node), proxies a local GraphHopper instance
- Routing: self-hosted GraphHopper via Docker (Rhône-Alpes OSM extract)

## Prerequisites

- Node ≥ 20 and pnpm
- Docker + Docker Compose
- A [MapTiler](https://cloud.maptiler.com/account/keys/) key (free tier, map tiles only)

## Setup (one time)

### 1. Dependencies

```bash
pnpm install
```

### 2. GraphHopper (Docker)

Download the GraphHopper jar + Rhône-Alpes OSM extract (~450 MB), then start the container:

```bash
./docker/graphhopper/download.sh
docker compose up -d graphhopper
docker compose logs -f graphhopper
```

The **first start** imports the OSM graph (~5 min, CPU and RAM intensive). Wait for `Started server at localhost:8989` before running the API. Subsequent starts load from cache in ~10 s.

### 3. Environment variables

```bash
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env
```

Then set `VITE_MAPTILER_API_KEY` in `apps/web/.env`.

## Dev

```bash
pnpm dev            # API + Web in parallel
# or separately:
pnpm api
pnpm web
```

- Web: http://localhost:5173
- API: http://localhost:3001 (check `PORT` in `apps/api/.env`)
- GraphHopper: http://localhost:8989

## Maintenance

**Reset the GraphHopper cache** (after changing config or PBF):

```bash
docker compose down
rm -rf docker/graphhopper/data/graph-cache
docker compose up -d graphhopper
```

**Switch region**: edit `PBF_URL` in `docker/graphhopper/download.sh` and the `rhone-alpes-latest.osm.pbf` references in `docker-compose.yml` + `docker/graphhopper/config.yml`, then re-download and reset the cache.

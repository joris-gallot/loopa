#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"
mkdir -p data

JAR_VERSION="11.0"
JAR_URL="https://repo1.maven.org/maven2/com/graphhopper/graphhopper-web/${JAR_VERSION}/graphhopper-web-${JAR_VERSION}.jar"
PBF_URL="https://download.geofabrik.de/europe/france/rhone-alpes-latest.osm.pbf"

if [ ! -f "data/graphhopper-web-${JAR_VERSION}.jar" ]; then
  echo "→ Downloading GraphHopper ${JAR_VERSION}..."
  curl -L --fail -o "data/graphhopper-web-${JAR_VERSION}.jar" "$JAR_URL"
else
  echo "✓ GraphHopper jar already present"
fi

if [ ! -f "data/rhone-alpes-latest.osm.pbf" ]; then
  echo "→ Downloading Rhône-Alpes OSM extract (~450 MB)..."
  curl -L --fail -o "data/rhone-alpes-latest.osm.pbf" "$PBF_URL"
else
  echo "✓ OSM extract already present"
fi

echo "Done. Next: docker compose up -d graphhopper"
echo "  First start imports the graph (~3-5 min, CPU + RAM intensive)."
echo "  Watch progress:  docker compose logs -f graphhopper"

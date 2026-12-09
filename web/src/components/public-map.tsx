"use client";

// The public map: OpenFreeMap's base map (streets and the shop/café labels of OpenStreetMap)
// with coloured markers for places that have a published accessibility level. Nearby
// markers are grouped into clusters with a count when zoomed out.
//
// MapLibre only works in the browser, so it's loaded inside useEffect (after the page has
// opened) instead of imported at the top: that keeps it out of the server bundle.

import "maplibre-gl/dist/maplibre-gl.css";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import type { GeoJSONSource, Map as MapLibreMap } from "maplibre-gl";
import { useT } from "@/components/lang-provider";
import { LEVEL_COLOR } from "@/lib/level-style";
import type { MapPlace } from "@/server/public-places";

/** Free, no key, made for MapLibre (decision 2026-12-10). Swappable: only this URL changes. */
const STYLE_URL = "https://tiles.openfreemap.org/styles/liberty";
const CHISINAU: [number, number] = [28.8575, 47.0105]; // [lng, lat]

type Props = {
  places: MapPlace[];
  /** The open place, if any: the map starts there. */
  selected?: { id: string; lat: number; lng: number } | null;
};

export function PublicMap({ places, selected }: Props) {
  const t = useT();
  const router = useRouter();
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibreMap | null>(null);

  // Create the map once.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const maplibregl = await import("maplibre-gl");
      if (cancelled || !container.current) return;
      // MapLibre's background file, copied into public/ by scripts/copy-map-worker.mts.
      maplibregl.setWorkerUrl("/maplibre-gl-worker.mjs");

      const m = new maplibregl.Map({
        container: container.current,
        style: STYLE_URL,
        center: selected ? [selected.lng, selected.lat] : CHISINAU,
        zoom: selected ? 16 : 12.5,
        minZoom: 10,
        maxBounds: [[28.55, 46.85], [29.15, 47.15]], // Chișinău and a bit around it
      });
      map.current = m;
      m.addControl(new maplibregl.NavigationControl({ showCompass: false }), "bottom-left");
      m.addControl(new maplibregl.GeolocateControl({ trackUserLocation: true }), "bottom-left");

      m.on("load", () => {
        // The style labels streets and places in English where it can ("Columna Street").
        // Use the local name from OpenStreetMap instead (Romanian in Chișinău).
        for (const layer of m.getStyle().layers) {
          if (layer.type !== "symbol") continue;
          const field = m.getLayoutProperty(layer.id, "text-field");
          if (field && JSON.stringify(field).includes("name")) {
            m.setLayoutProperty(layer.id, "text-field", ["coalesce", ["get", "name"], ["get", "name:latin"]]);
          }
        }

        m.addSource("places", { type: "geojson", data: toGeoJson(places), cluster: true, clusterRadius: 40, clusterMaxZoom: 15 });

        // Clusters: a dark circle with the number of places inside.
        m.addLayer({
          id: "clusters",
          type: "circle",
          source: "places",
          filter: ["has", "point_count"],
          paint: { "circle-color": "#1f2937", "circle-radius": ["step", ["get", "point_count"], 16, 10, 20, 50, 26], "circle-stroke-width": 2, "circle-stroke-color": "#fff" },
        });
        m.addLayer({
          id: "cluster-count",
          type: "symbol",
          source: "places",
          filter: ["has", "point_count"],
          layout: { "text-field": ["get", "point_count_abbreviated"], "text-font": ["Noto Sans Bold"], "text-size": 13 },
          paint: { "text-color": "#fff" },
        });

        // One place: a circle in its level's colour.
        m.addLayer({
          id: "place",
          type: "circle",
          source: "places",
          filter: ["!", ["has", "point_count"]],
          paint: {
            "circle-color": ["match", ["get", "level"], "accessible", LEVEL_COLOR.accessible, "partial", LEVEL_COLOR.partial, LEVEL_COLOR.inaccessible],
            "circle-radius": 9,
            "circle-stroke-width": 2.5,
            "circle-stroke-color": "#fff",
          },
        });

        m.on("click", "clusters", async (e) => {
          const feature = e.features?.[0];
          if (!feature) return;
          const source = m.getSource("places") as GeoJSONSource;
          const zoom = await source.getClusterExpansionZoom(feature.properties.cluster_id);
          m.easeTo({ center: (feature.geometry as GeoJSON.Point).coordinates as [number, number], zoom });
        });
        m.on("click", "place", (e) => {
          const id = e.features?.[0]?.properties.id;
          // Same page with ?place=: the map stays as it is, the panel opens.
          if (id) router.push(`/?place=${id}`, { scroll: false });
        });
        for (const layer of ["clusters", "place"]) {
          m.on("mouseenter", layer, () => (m.getCanvas().style.cursor = "pointer"));
          m.on("mouseleave", layer, () => (m.getCanvas().style.cursor = ""));
        }
      });
    })();
    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
    };
    // Created once; later changes are handled by the effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // New marker data (e.g. after a language switch re-renders the page).
  useEffect(() => {
    const source = map.current?.getSource("places") as GeoJSONSource | undefined;
    source?.setData(toGeoJson(places));
  }, [places]);

  // Opening a place from somewhere else (later: search) moves the map to it.
  useEffect(() => {
    if (selected && map.current) map.current.easeTo({ center: [selected.lng, selected.lat], zoom: Math.max(map.current.getZoom(), 16) });
  }, [selected?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Two boxes: MapLibre's stylesheet makes the map box `position: relative`, so the outer
  // box fills the space and the map box simply takes its full size.
  return (
    <div className="absolute inset-0">
      <div ref={container} role="region" aria-label={t("Map of places in Chișinău")} className="size-full" />
    </div>
  );
}

function toGeoJson(places: MapPlace[]): GeoJSON.FeatureCollection<GeoJSON.Point> {
  return {
    type: "FeatureCollection",
    features: places.map((p) => ({
      type: "Feature",
      geometry: { type: "Point", coordinates: [p.lng, p.lat] },
      properties: { id: p.id, name: p.name, level: p.level },
    })),
  };
}

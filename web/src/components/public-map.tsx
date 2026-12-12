"use client";

// The public map: OpenFreeMap's base map (streets and the shop/café icons of OpenStreetMap)
// with coloured markers for places that have a published accessibility level. Nearby
// markers are grouped into clusters with a count when zoomed out.
//
// - Click a coloured marker, or a base-map icon of one of our places: its panel opens.
// - The open place gets a dark ring, so it can be found even without a coloured marker.
//
// MapLibre only works in the browser, so it's loaded inside useEffect (after the page has
// opened) instead of imported at the top: that keeps it out of the server bundle.

import "maplibre-gl/dist/maplibre-gl.css";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import type { ExpressionSpecification, GeoJSONSource, Map as MapLibreMap, MapMouseEvent, Popup } from "maplibre-gl";
import { placeForMapIcon } from "@/app/actions";
import { useT } from "@/components/lang-provider";
import { LEVEL_COLOR } from "@/lib/level-style";
import type { MapPlace } from "@/server/public-places";

/** Free, no key, made for MapLibre (decision 2026-12-10). Swappable: only this URL changes. */
const STYLE_URL = "https://tiles.openfreemap.org/styles/liberty";
const CHISINAU: [number, number] = [28.8575, 47.0105]; // [lng, lat]

type Selected = { id: string; lat: number; lng: number };
type Props = {
  places: MapPlace[];
  /** The open place, if any: the map starts there and rings it. */
  selected?: Selected | null;
};

export function PublicMap({ places, selected }: Props) {
  const t = useT();
  const router = useRouter();
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibreMap | null>(null);
  // The map's click handlers are created once; these refs let them see the latest values.
  const latest = useRef({ t, selected });
  useEffect(() => {
    latest.current = { t, selected };
  });

  // Create the map once.
  useEffect(() => {
    let cancelled = false;
    let popup: Popup | null = null;
    (async () => {
      const maplibregl = await import("maplibre-gl");
      if (cancelled || !container.current) return;
      // MapLibre's background file, copied into public/ by scripts/copy-map-worker.mts.
      maplibregl.setWorkerUrl("/maplibre-gl-worker.mjs");

      const start = latest.current.selected ?? null;
      const m = new maplibregl.Map({
        container: container.current,
        style: STYLE_URL,
        center: start ? [start.lng, start.lat] : CHISINAU,
        zoom: start ? 16 : 12.5,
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
        // The base map's own place icons (shops, cafés, pharmacies…).
        const iconLayers = m.getStyle().layers.filter((l) => "source-layer" in l && l["source-layer"] === "poi").map((l) => l.id);

        // The open place: a dark ring, drawn under the markers.
        m.addSource("selected", { type: "geojson", data: ringData(start) });
        m.addLayer({
          id: "selected-ring",
          type: "circle",
          source: "selected",
          paint: { "circle-radius": 16, "circle-color": "rgba(17,24,39,0.15)", "circle-stroke-width": 3, "circle-stroke-color": "#111827" },
        });

        // Each cluster also counts its places per level (clusterProperties), to colour it by the majority.
        m.addSource("places", {
          type: "geojson",
          data: toGeoJson(places),
          cluster: true,
          clusterRadius: 40,
          clusterMaxZoom: 15,
          clusterProperties: {
            accessible: ["+", ["case", ["==", ["get", "level"], "accessible"], 1, 0]],
            partial: ["+", ["case", ["==", ["get", "level"], "partial"], 1, 0]],
            inaccessible: ["+", ["case", ["==", ["get", "level"], "inaccessible"], 1, 0]],
          },
        });
        // Clusters: a circle with the number of places inside, in the colour of the level most of them have.
        // Green or red only with a clear majority; a tie (or mostly partial) is amber, "mixed".
        const a: ExpressionSpecification = ["get", "accessible"];
        const p: ExpressionSpecification = ["get", "partial"];
        const i: ExpressionSpecification = ["get", "inaccessible"];
        m.addLayer({
          id: "clusters",
          type: "circle",
          source: "places",
          filter: ["has", "point_count"],
          paint: {
            "circle-color": [
              "case",
              ["all", [">", a, p], [">", a, i]], LEVEL_COLOR.accessible,
              ["all", [">", i, p], [">", i, a]], LEVEL_COLOR.inaccessible,
              LEVEL_COLOR.partial,
            ],
            "circle-radius": ["step", ["get", "point_count"], 16, 10, 20, 50, 26], "circle-stroke-width": 2, "circle-stroke-color": "#fff" },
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

        // One click handler for everything, so our markers always win over the icons under them.
        m.on("click", async (e: MapMouseEvent) => {
          popup?.remove();
          const near = (layers: string[]) =>
            m.queryRenderedFeatures([[e.point.x - 6, e.point.y - 6], [e.point.x + 6, e.point.y + 6]], { layers });

          const cluster = near(["clusters"])[0];
          if (cluster) {
            const source = m.getSource("places") as GeoJSONSource;
            const zoom = await source.getClusterExpansionZoom(cluster.properties.cluster_id);
            m.easeTo({ center: (cluster.geometry as GeoJSON.Point).coordinates as [number, number], zoom });
            return;
          }
          const marker = near(["place"])[0];
          if (marker) return open(marker.properties.id);

          const icon = near(iconLayers)[0];
          if (!icon) return;
          const id = await placeForMapIcon(icon.id);
          if (id) return open(id);
          // A bus stop, an office, an ATM… or a hidden place: say so instead of doing nothing.
          popup = new maplibregl.Popup({ closeButton: false, offset: 12 })
            .setLngLat(e.lngLat)
            .setText(latest.current.t("This place isn't on the map yet."))
            .addTo(m);
        });

        for (const layer of ["clusters", "place", ...iconLayers]) {
          m.on("mouseenter", layer, () => (m.getCanvas().style.cursor = "pointer"));
          m.on("mouseleave", layer, () => (m.getCanvas().style.cursor = ""));
        }
      });

      // Same page with ?place=: the map stays as it is, the panel opens.
      function open(id: string) {
        router.push(`/?place=${id}`, { scroll: false });
      }
    })();
    return () => {
      cancelled = true;
      popup?.remove();
      map.current?.remove();
      map.current = null;
    };
    // Created once; later changes are handled by the effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // New marker data (e.g. after a language switch re-renders the page).
  useEffect(() => {
    (map.current?.getSource("places") as GeoJSONSource | undefined)?.setData(toGeoJson(places));
  }, [places]);

  // Another place opened (marker, icon or search): ring it and move the map to it.
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    (m.getSource("selected") as GeoJSONSource | undefined)?.setData(ringData(selected ?? null));
    if (selected) m.easeTo({ center: [selected.lng, selected.lat], zoom: Math.max(m.getZoom(), 16) });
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

function ringData(selected: Selected | null): GeoJSON.FeatureCollection<GeoJSON.Point> {
  return {
    type: "FeatureCollection",
    features: selected ? [{ type: "Feature", geometry: { type: "Point", coordinates: [selected.lng, selected.lat] }, properties: {} }] : [],
  };
}

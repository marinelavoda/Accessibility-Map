// The base map's place icons (OpenFreeMap, OpenMapTiles "poi" layer) carry an ID made from the
// OpenStreetMap ID and one extra digit for its type: 37216426541 = node 3721642654.
// 1 = node (a point), 2 = way (a building or area), 3 = relation (several parts).
// Checked against the import on 2026-12-10: every matching icon pointed at the right place.

export type OsmRef = { osmType: "node" | "way" | "relation"; osmId: number };

const TYPES = { 1: "node", 2: "way", 3: "relation" } as const;

/** The OpenStreetMap element behind a base-map icon, or null if the ID doesn't look like one. */
export function osmRefFromFeatureId(featureId: unknown): OsmRef | null {
  const id = typeof featureId === "string" ? Number(featureId) : featureId;
  if (typeof id !== "number" || !Number.isSafeInteger(id) || id < 10) return null;
  const osmType = TYPES[(id % 10) as keyof typeof TYPES];
  return osmType ? { osmType, osmId: Math.floor(id / 10) } : null;
}

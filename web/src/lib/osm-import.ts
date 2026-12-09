// The decisions of the OpenStreetMap import (scripts/osm-import.mts), kept free of network
// and database code so they can be tested (test/osm-import.test.mts).
//
// - Which OpenStreetMap elements become places, and in which category.
// - What a place's name, other names, location and address are.
// - On a re-run (refresh): what is new, what changed, and what disappeared.
//
// The import NEVER touches the published fields (published_level, has_designated_parking,
// last_verified_at): only the approval step writes those (hard rule 3).

/** One element as Overpass returns it with `out center tags`. */
export type OsmElement = {
  type: "node" | "way" | "relation";
  id: number;
  lat?: number;
  lon?: number;
  /** Middle of a building or area (ways and relations). */
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
};

/** A category and the OpenStreetMap tags that belong to it, in display order. */
export type CategoryRule = { id: string; osmTags: string[] };

/** A place's own details, as OpenStreetMap describes it. */
export type ImportedPlace = {
  osmType: OsmElement["type"];
  osmId: number;
  osmTag: string; // the tag that chose the category, e.g. "amenity=cafe"
  name: string;
  otherNames: string[] | null;
  categoryId: string;
  lat: number;
  lng: number;
  address: string | null;
};

/** The details the import compares and may update. */
export const DETAIL_FIELDS = ["name", "otherNames", "categoryId", "lat", "lng", "address", "osmTag"] as const;
export type DetailField = (typeof DETAIL_FIELDS)[number];
type Details = Pick<ImportedPlace, DetailField>;

/** An OpenStreetMap place already in the database. */
export type ExistingPlace = Details & {
  id: string;
  osmType: OsmElement["type"];
  osmId: number;
  status: "active" | "hidden" | "gone_from_osm";
  hasAssessments: boolean;
  /** Fields a person corrected on the dashboard: the import keeps those (decision 2026-12-10). */
  adminEditedFields: DetailField[];
};

// ---------------------------------------------------------------------------
// From OpenStreetMap tags to a place
// ---------------------------------------------------------------------------

/** "amenity=cafe" → ["amenity", "cafe"]; "shop=*" → ["shop", "*"] (any value). */
function splitTag(tag: string): [string, string] {
  const at = tag.indexOf("=");
  return [tag.slice(0, at), tag.slice(at + 1)];
}

/** The first category (in display order) with a tag the element has. */
export function matchCategory(
  tags: Record<string, string>,
  categories: CategoryRule[],
): { categoryId: string; osmTag: string } | null {
  for (const category of categories) {
    for (const rule of category.osmTags) {
      const [key, value] = splitTag(rule);
      const actual = tags[key];
      if (actual === undefined || actual === "no") continue;
      if (value === "*" || value === actual) return { categoryId: category.id, osmTag: `${key}=${actual}` };
    }
  }
  return null;
}

/** OpenStreetMap tags that hold other names. Some hold several, separated by ";". */
const OTHER_NAME_TAGS = ["name", "name:ro", "name:ru", "short_name", "alt_name", "old_name", "official_name"];

/** Turns one Overpass element into a place, or null if it isn't one we import. */
export function toPlace(element: OsmElement, categories: CategoryRule[]): ImportedPlace | null {
  const tags = element.tags ?? {};
  // Romanian name first: some places are tagged name=<Russian> plus name:ro.
  const name = (tags["name:ro"] ?? tags.name)?.trim();
  if (!name) return null;

  const match = matchCategory(tags, categories);
  if (!match) return null;

  const lat = element.lat ?? element.center?.lat;
  const lng = element.lon ?? element.center?.lon;
  if (lat === undefined || lng === undefined) return null;

  const others = OTHER_NAME_TAGS.flatMap((tag) => (tags[tag] ?? "").split(";"))
    .map((n) => n.trim())
    .filter((n, i, all) => n !== "" && n !== name && all.indexOf(n) === i);

  const street = tags["addr:street"]?.trim();
  const number = tags["addr:housenumber"]?.trim();
  const address = street ? (number ? `${street} ${number}` : street) : null;

  return {
    osmType: element.type,
    osmId: element.id,
    osmTag: match.osmTag,
    name,
    otherNames: others.length > 0 ? others : null,
    categoryId: match.categoryId,
    lat: round(lat),
    lng: round(lng),
    address,
  };
}

/** 7 decimals ≈ 1 cm: enough, and stops tiny float differences counting as "moved". */
function round(n: number) {
  return Math.round(n * 1e7) / 1e7;
}

/** The Overpass query: every named element in the area with one of the categories' tags. */
export function overpassQuery(areaId: number, categories: CategoryRule[]): string {
  const rules = [...new Set(categories.flatMap((c) => c.osmTags))];
  const parts = rules.map((rule) => {
    const [key, value] = splitTag(rule);
    const filter = value === "*" ? `["${key}"]` : `["${key}"="${value}"]`;
    return `nwr${filter}["name"](area.a);`;
  });
  return `[out:json][timeout:180];area(${areaId})->.a;(${parts.join("")});out center tags;`;
}

// ---------------------------------------------------------------------------
// Comparing a new download with the database
// ---------------------------------------------------------------------------

export type PlaceUpdate = {
  id: string;
  name: string;
  oldValues: Partial<Details> & { status?: ExistingPlace["status"] };
  newValues: Partial<Details> & { status?: ExistingPlace["status"] };
};

export type ImportPlan = {
  inserts: ImportedPlace[];
  updates: PlaceUpdate[];
  /** Found again with nothing to change: only their osm_synced_at is set. */
  unchanged: string[];
  /** Gone from OpenStreetMap but assessed: kept, status gone_from_osm. */
  markGone: ExistingPlace[];
  /** Gone from OpenStreetMap, never assessed: deleted. */
  deletes: ExistingPlace[];
  /** OpenStreetMap changed a field a person had corrected; the correction was kept. */
  keptCorrections: { id: string; name: string; fields: DetailField[] }[];
};

/** Thrown when the download looks incomplete, so places aren't deleted by mistake. */
export class ImportTooSmallError extends Error {}

/**
 * What a run should change. `minShare`: if the database already holds more than 50 OpenStreetMap
 * places and the download has fewer than this share of them, stop (Overpass probably sent part of
 * the data, or a category lost its tags).
 */
export function planOsmImport(existing: ExistingPlace[], fetched: ImportedPlace[], minShare = 0.8): ImportPlan {
  const stillThere = existing.filter((p) => p.status !== "gone_from_osm").length;
  if (stillThere > 50 && fetched.length < stillThere * minShare) {
    throw new ImportTooSmallError(
      `The download has ${fetched.length} places, but the database has ${stillThere}. ` +
        `Stopping so nothing is deleted by mistake. Try again later, or check the categories' OpenStreetMap tags.`,
    );
  }

  const key = (p: { osmType: string; osmId: number }) => `${p.osmType}/${p.osmId}`;
  const byKey = new Map(existing.map((p) => [key(p), p]));
  const plan: ImportPlan = { inserts: [], updates: [], unchanged: [], markGone: [], deletes: [], keptCorrections: [] };

  for (const place of fetched) {
    const current = byKey.get(key(place));
    if (!current) {
      plan.inserts.push(place);
      continue;
    }
    byKey.delete(key(place));

    // Location is one thing: if a person moved the place, keep both coordinates.
    const corrected = new Set<DetailField>(current.adminEditedFields);
    if (corrected.has("lat") || corrected.has("lng")) corrected.add("lat").add("lng");

    const update: PlaceUpdate = { id: current.id, name: current.name, oldValues: {}, newValues: {} };
    const kept: DetailField[] = [];
    for (const field of DETAIL_FIELDS) {
      if (same(current[field], place[field])) continue;
      if (corrected.has(field)) {
        kept.push(field);
        continue;
      }
      Object.assign(update.oldValues, { [field]: current[field] });
      Object.assign(update.newValues, { [field]: place[field] });
    }
    // Back in OpenStreetMap: show it again. A hidden place stays hidden.
    if (current.status === "gone_from_osm") {
      update.oldValues.status = "gone_from_osm";
      update.newValues.status = "active";
    }

    if (kept.length > 0) plan.keptCorrections.push({ id: current.id, name: current.name, fields: kept });
    if (Object.keys(update.newValues).length > 0) plan.updates.push(update);
    else plan.unchanged.push(current.id);
  }

  // Whatever is left wasn't in the download.
  for (const place of byKey.values()) {
    if (place.status === "gone_from_osm") continue; // already marked
    if (place.hasAssessments) plan.markGone.push(place);
    else plan.deletes.push(place);
  }
  return plan;
}

function same(a: unknown, b: unknown) {
  return JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
}

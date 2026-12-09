import assert from "node:assert/strict";
import { test } from "node:test";
import {
  ImportTooSmallError,
  matchCategory,
  overpassQuery,
  planOsmImport,
  toPlace,
  type CategoryRule,
  type ExistingPlace,
  type ImportedPlace,
} from "../src/lib/osm-import.ts";

const CATEGORIES: CategoryRule[] = [
  { id: "cat_health", osmTags: ["amenity=pharmacy", "healthcare=*"] },
  { id: "cat_food", osmTags: ["amenity=cafe"] },
  { id: "cat_shops", osmTags: ["shop=*", "amenity=marketplace"] },
  { id: "cat_other", osmTags: [] },
];

test("category: first matching category wins; '*' matches any value except 'no'", () => {
  assert.deepEqual(matchCategory({ amenity: "pharmacy" }, CATEGORIES), { categoryId: "cat_health", osmTag: "amenity=pharmacy" });
  assert.deepEqual(matchCategory({ shop: "bakery" }, CATEGORIES), { categoryId: "cat_shops", osmTag: "shop=bakery" });
  assert.deepEqual(matchCategory({ shop: "chemist", healthcare: "pharmacy" }, CATEGORIES)?.categoryId, "cat_health");
  assert.equal(matchCategory({ shop: "no" }, CATEGORIES), null);
  assert.equal(matchCategory({ amenity: "bench" }, CATEGORIES), null);
});

test("place: Romanian name first, other names collected, address built, way uses its centre", () => {
  const place = toPlace(
    {
      type: "way",
      id: 42,
      center: { lat: 47.024812345678, lon: 28.83 },
      tags: { amenity: "cafe", name: "Кафе Ромашка", "name:ro": "Cafenea Romașca", alt_name: "Romașca;Ромашка", "addr:street": "strada Pușkin", "addr:housenumber": "22" },
    },
    CATEGORIES,
  );
  assert.deepEqual(place, {
    osmType: "way",
    osmId: 42,
    osmTag: "amenity=cafe",
    name: "Cafenea Romașca",
    otherNames: ["Кафе Ромашка", "Romașca", "Ромашка"],
    categoryId: "cat_food",
    lat: 47.0248123,
    lng: 28.83,
    address: "strada Pușkin 22",
  });
});

test("place: skipped without a name, a category or a location", () => {
  assert.equal(toPlace({ type: "node", id: 1, lat: 47, lon: 28, tags: { amenity: "cafe" } }, CATEGORIES), null);
  assert.equal(toPlace({ type: "node", id: 1, lat: 47, lon: 28, tags: { amenity: "bench", name: "X" } }, CATEGORIES), null);
  assert.equal(toPlace({ type: "relation", id: 1, tags: { amenity: "cafe", name: "X" } }, CATEGORIES), null);
});

test("Overpass query asks once per tag, named elements only, in the area", () => {
  const q = overpassQuery(3601748490, CATEGORIES);
  assert.match(q, /area\(3601748490\)/);
  assert.match(q, /nwr\["amenity"="pharmacy"\]\["name"\]\(area\.a\);/);
  assert.match(q, /nwr\["shop"\]\["name"\]\(area\.a\);/);
  assert.match(q, /out center tags;$/);
});

// ---------------------------------------------------------------------------

const fetched = (osmId: number, extra: Partial<ImportedPlace> = {}): ImportedPlace => ({
  osmType: "node",
  osmId,
  osmTag: "amenity=cafe",
  name: `Cafe ${osmId}`,
  otherNames: null,
  categoryId: "cat_food",
  lat: 47,
  lng: 28,
  address: null,
  ...extra,
});
const existing = (osmId: number, extra: Partial<ExistingPlace> = {}): ExistingPlace => ({
  ...fetched(osmId),
  id: `p${osmId}`,
  status: "active",
  hasAssessments: false,
  adminEditedFields: [],
  ...extra,
});

test("refresh: new, changed, unchanged", () => {
  const plan = planOsmImport([existing(1), existing(2)], [fetched(1), fetched(2, { name: "Cafe Nou" }), fetched(3)]);
  assert.deepEqual(plan.inserts.map((p) => p.osmId), [3]);
  assert.deepEqual(plan.unchanged, ["p1"]);
  assert.deepEqual(plan.updates, [{ id: "p2", name: "Cafe 2", oldValues: { name: "Cafe 2" }, newValues: { name: "Cafe Nou" } }]);
});

test("refresh: gone from OpenStreetMap → assessed places kept as gone, others deleted", () => {
  const plan = planOsmImport([existing(1, { hasAssessments: true }), existing(2), existing(3, { status: "gone_from_osm", hasAssessments: true })], []);
  assert.deepEqual(plan.markGone.map((p) => p.id), ["p1"]);
  assert.deepEqual(plan.deletes.map((p) => p.id), ["p2"]);
});

test("refresh: a place back in OpenStreetMap becomes active; a hidden one stays hidden", () => {
  const plan = planOsmImport([existing(1, { status: "gone_from_osm" }), existing(2, { status: "hidden" })], [fetched(1), fetched(2)]);
  assert.deepEqual(plan.updates, [{ id: "p1", name: "Cafe 1", oldValues: { status: "gone_from_osm" }, newValues: { status: "active" } }]);
  assert.deepEqual(plan.unchanged, ["p2"]);
});

test("refresh: a person's correction is kept; moving one coordinate keeps the whole location", () => {
  const plan = planOsmImport(
    [existing(1, { name: "Fixed name", lat: 47.1, adminEditedFields: ["name", "lat"] })],
    [fetched(1, { name: "OSM name", lat: 47.2, lng: 28.5, address: "str. Nouă 1" })],
  );
  assert.deepEqual(plan.updates, [{ id: "p1", name: "Fixed name", oldValues: { address: null }, newValues: { address: "str. Nouă 1" } }]);
  assert.deepEqual(plan.keptCorrections, [{ id: "p1", name: "Fixed name", fields: ["name", "lat", "lng"] }]);
});

test("refresh: published fields are never part of an update", () => {
  const plan = planOsmImport([existing(1)], [fetched(1, { name: "X", lat: 46, address: "Y" })]);
  for (const field of ["publishedLevel", "hasDesignatedParking", "lastVerifiedAt", "published_level"]) {
    assert.equal(field in plan.updates[0].newValues, false);
  }
});

test("refresh: stops when the download is much smaller than the database", () => {
  const many = Array.from({ length: 100 }, (_, i) => existing(i));
  assert.throws(() => planOsmImport(many, many.slice(0, 50).map((p) => fetched(p.osmId))), ImportTooSmallError);
  assert.doesNotThrow(() => planOsmImport(many, many.slice(0, 90).map((p) => fetched(p.osmId))));
});

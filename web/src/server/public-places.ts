// Read-only queries for what the PUBLIC may see (hard rule 2 in CLAUDE.md):
// active places, and for places with a published level, their current (approved) assessment.
// Pending, rejected and hidden data never leaves this file.

import { and, asc, eq, isNotNull, sql } from "drizzle-orm";
import { getDb } from "@/db";
import type { OsmRef } from "@/lib/map-feature-id";
import { toSearchQuery } from "@/lib/place-filters";
import {
  answers,
  assessments,
  categories,
  criteria,
  criterionResults,
  photos,
  places,
  questions,
  type AnswerValue,
  type QuestionOption,
  type Translated,
} from "@/db/schema";

export type Level = NonNullable<(typeof places.$inferSelect)["publishedLevel"]>;

/** One coloured marker on the map. Unrated places aren't sent: the base map shows them. */
export type MapPlace = { id: string; name: string; lat: number; lng: number; level: Level };

export type PublicCriterion = {
  name: Translated;
  level: (typeof criterionResults.$inferSelect)["level"];
  answer?: Translated; // the main answer, e.g. "Not needed (step-free entrance)"
  details: Translated[]; // checkbox answers, e.g. barriers or ramp surface
  notes?: string;
  photoIds: string[]; // shown through /photos/<id>
};

export type PublicPlace = {
  id: string;
  name: string;
  otherNames: string[] | null;
  address: string | null;
  category: Translated;
  lat: number;
  lng: number;
  /** Empty = "Not yet rated". */
  level: Level | null;
  hasDesignatedParking: boolean | null;
  lastVerifiedAt: Date | null;
  criteria: PublicCriterion[];
};

/** Every active place with a published level: the map's coloured markers. */
/** True while made-up demo ratings are on the map (scripts/demo-data.mts), so the map can say so. */
export async function hasDemoData(): Promise<boolean> {
  const rows = await getDb().all<{ x: number }>(
    sql`SELECT 1 AS x FROM assessments WHERE substr(id, 1, 5) = 'demo_' AND is_current = 1 LIMIT 1`,
  );
  return rows.length > 0;
}

export async function listMapPlaces(): Promise<MapPlace[]> {
  const rows = await getDb()
    .select({ id: places.id, name: places.name, lat: places.lat, lng: places.lng, level: places.publishedLevel })
    .from(places)
    .where(and(eq(places.status, "active"), isNotNull(places.publishedLevel)));
  return rows.map((r) => ({ ...r, level: r.level! }));
}

/** The active place imported from this OpenStreetMap element (a tapped base-map icon), or null. */
export async function findPlaceByOsm(ref: OsmRef): Promise<string | null> {
  const [row] = await getDb()
    .select({ id: places.id })
    .from(places)
    .where(and(eq(places.osmType, ref.osmType), eq(places.osmId, ref.osmId), eq(places.status, "active")));
  return row?.id ?? null;
}

export type SearchResult = { id: string; name: string; address: string | null; category: Translated; level: Level | null };

/**
 * Search suggestions for the map: active places only, rated or not, best matches first.
 * Same search index and query rules as the dashboard (toSearchQuery: diacritics ignored,
 * every word must match the start of a word in the name, other names or address).
 */
export async function searchPublicPlaces(text: string, limit = 8): Promise<SearchResult[]> {
  const match = toSearchQuery(text);
  if (!match) return [];
  // Plain SQL: Drizzle can't join the search index (an FTS5 table) or sort by its rank.
  const rows = await getDb().all<{ id: string; name: string; address: string | null; category: string; level: Level | null }>(sql`
    SELECT p.id, p.name, p.address, c.name AS category, p.published_level AS level
    FROM place_search s
    JOIN places p ON p.id = s.place_id
    JOIN categories c ON c.id = p.category_id
    WHERE place_search MATCH ${match} AND p.status = 'active'
    ORDER BY s.rank
    LIMIT ${limit}`);
  return rows.map((r) => ({ ...r, category: JSON.parse(r.category) as Translated }));
}

export type NearbyPlace = SearchResult & { meters: number };

/**
 * The active places closest to a point (rated or not), nearest first, within about 1.5 km.
 * Distances are approximate (fine at city scale): metres per degree of latitude, and of
 * longitude at this latitude. Plain SQL so the database sorts; 7,700 rows need no index.
 */
export async function nearbyPublicPlaces(lat: number, lng: number, limit = 10): Promise<NearbyPlace[]> {
  const mLat = 111_320;
  const mLng = 111_320 * Math.cos((lat * Math.PI) / 180);
  const box = 0.015; // degrees, about 1.6 km north-south and 1.1 km east-west
  const rows = await getDb().all<{ id: string; name: string; address: string | null; category: string; level: Level | null; d2: number }>(sql`
    SELECT p.id, p.name, p.address, c.name AS category, p.published_level AS level,
      ((p.lat - ${lat}) * ${mLat}) * ((p.lat - ${lat}) * ${mLat}) + ((p.lng - ${lng}) * ${mLng}) * ((p.lng - ${lng}) * ${mLng}) AS d2
    FROM places p
    JOIN categories c ON c.id = p.category_id
    WHERE p.status = 'active'
      AND p.lat BETWEEN ${lat - box} AND ${lat + box}
      AND p.lng BETWEEN ${lng - box} AND ${lng + box}
    ORDER BY d2
    LIMIT ${limit}`);
  return rows.map(({ d2, ...r }) => ({ ...r, category: JSON.parse(r.category) as Translated, meters: Math.round(Math.sqrt(d2)) }));
}

/** One active place with its published assessment, or null (missing, hidden or gone from OpenStreetMap). */
export async function getPublicPlace(placeId: string): Promise<PublicPlace | null> {
  const db = getDb();

  // Run outside a batch: places.name and categories.name share a column name (see CLAUDE.md).
  const [place] = await db
    .select({
      id: places.id,
      name: places.name,
      otherNames: places.otherNames,
      address: places.address,
      category: categories.name,
      lat: places.lat,
      lng: places.lng,
      level: places.publishedLevel,
      hasDesignatedParking: places.hasDesignatedParking,
      lastVerifiedAt: places.lastVerifiedAt,
    })
    .from(places)
    .innerJoin(categories, eq(categories.id, places.categoryId))
    .where(and(eq(places.id, placeId), eq(places.status, "active")));
  if (!place) return null;
  // No published level: show nothing of any assessment, approved or not.
  if (!place.level) return { ...place, criteria: [] };

  // Only the current (approved) assessment of this published, active place.
  const current = and(
    eq(assessments.placeId, placeId),
    eq(assessments.isCurrent, true),
    eq(places.status, "active"),
    isNotNull(places.publishedLevel),
  );

  const resultRows = await db
    .select({ resultId: criterionResults.id, name: criteria.name, level: criterionResults.level })
    .from(criterionResults)
    .innerJoin(assessments, eq(assessments.id, criterionResults.assessmentId))
    .innerJoin(places, eq(places.id, assessments.placeId))
    .innerJoin(criteria, eq(criteria.id, criterionResults.criterionId))
    .where(current)
    .orderBy(asc(criteria.displayOrder));

  // The answers behind those results (imported assessments may have none).
  const answerRows = await db
    .select({
      resultId: answers.criterionResultId,
      questionType: questions.type,
      isMain: questions.isMain,
      options: questions.options,
      value: answers.value,
    })
    .from(answers)
    .innerJoin(questions, eq(questions.id, answers.questionId))
    .innerJoin(criterionResults, eq(criterionResults.id, answers.criterionResultId))
    .innerJoin(assessments, eq(assessments.id, criterionResults.assessmentId))
    .innerJoin(places, eq(places.id, assessments.placeId))
    .where(current);

  const byResult = new Map<string, PublicCriterion>();
  const list: PublicCriterion[] = [];
  for (const r of resultRows) {
    const criterion: PublicCriterion = { name: r.name, level: r.level, details: [], photoIds: [] };
    byResult.set(r.resultId, criterion);
    list.push(criterion);
  }
  for (const a of answerRows) {
    const criterion = byResult.get(a.resultId);
    if (!criterion) continue;
    if (a.questionType === "text") criterion.notes = String(a.value);
    else if (a.isMain) criterion.answer = optionLabel(a.options, a.value);
    else criterion.details = toList(a.value).map((code) => optionLabel(a.options, code));
  }

  // The photos of those results (same conditions: current assessment of a published, active place).
  const photoRows = await db
    .select({ id: photos.id, resultId: photos.criterionResultId })
    .from(photos)
    .innerJoin(criterionResults, eq(criterionResults.id, photos.criterionResultId))
    .innerJoin(assessments, eq(assessments.id, criterionResults.assessmentId))
    .innerJoin(places, eq(places.id, assessments.placeId))
    .where(current)
    .orderBy(asc(photos.position));
  for (const p of photoRows) byResult.get(p.resultId)?.photoIds.push(p.id);

  return { ...place, criteria: list };
}

/** Turns an option code like "not_needed" into its label, falling back to the code itself. */
function optionLabel(options: QuestionOption[] | null, value: AnswerValue): Translated {
  const code = String(value);
  return options?.find((o) => o.code === code)?.label ?? { ro: code, en: code };
}

function toList(value: AnswerValue): string[] {
  return Array.isArray(value) ? value : [value];
}

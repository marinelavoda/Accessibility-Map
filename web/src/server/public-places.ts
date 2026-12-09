// Read-only queries for what the PUBLIC may see (hard rule 2 in CLAUDE.md):
// active places, and for places with a published level, their current (approved) assessment.
// Pending, rejected and hidden data never leaves this file.

import { and, asc, eq, isNotNull } from "drizzle-orm";
import { getDb } from "@/db";
import {
  answers,
  assessments,
  categories,
  criteria,
  criterionResults,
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
export async function listMapPlaces(): Promise<MapPlace[]> {
  const rows = await getDb()
    .select({ id: places.id, name: places.name, lat: places.lat, lng: places.lng, level: places.publishedLevel })
    .from(places)
    .where(and(eq(places.status, "active"), isNotNull(places.publishedLevel)));
  return rows.map((r) => ({ ...r, level: r.level! }));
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
    const criterion: PublicCriterion = { name: r.name, level: r.level, details: [] };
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

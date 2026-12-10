// "Assess this place": a signed-in person sends answers about an existing place.
// Only ever called from the assess page's server action, AFTER requireRole("user").
//
// A submission is saved as a NEW assessment that is not current, plus a pending `submissions` row,
// the rules' suggestion and change_log rows, all in ONE batch (hard rules 4 and 5). Nothing public
// changes: only a reviewer's approval publishes (hard rule 3, see review.ts).

import { getCloudflareContext } from "@opennextjs/cloudflare";
import { and, eq, sql } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import { getDb } from "@/db";
import { answers, assessments, changeLog, criterionResults, photos, places, scoreSuggestions, submissions } from "@/db/schema";
import { detectPhotoType, MAX_PHOTO_BYTES, MAX_PHOTOS_PER_CRITERION } from "@/lib/photo-rules";
import type { Correction } from "./approval-plan";
import { loadQuestionnaire, loadResults } from "./review";
import { planSubmission, SubmissionError, type FormCriterion } from "./submission-plan";
import type { CurrentUser } from "./require-role";

export { SubmissionError };

/** At most this many submissions per person can wait for review at once (keeps the queue usable). */
export const MAX_PENDING_PER_PERSON = 20;

/** Active criteria with their active questions, in form order. */
export async function loadActiveQuestionnaire() {
  const questionnaire = await loadQuestionnaire();
  return questionnaire
    .filter((c) => c.isActive)
    .map((c) => ({ ...c, questions: c.questions.filter((q) => q.isActive) }))
    .filter((c) => c.questions.some((q) => q.code === "main"));
}

/** How many submissions this person has waiting: for this place, and in total. */
export async function pendingCounts(userId: string, placeId: string) {
  const [row] = await getDb()
    .select({
      total: sql<number>`count(*)`,
      forPlace: sql<number>`coalesce(sum(${assessments.placeId} = ${placeId}), 0)`,
    })
    .from(submissions)
    .innerJoin(assessments, eq(assessments.id, submissions.assessmentId))
    .where(and(eq(submissions.submittedBy, userId), eq(submissions.status, "pending")));
  return { total: Number(row?.total ?? 0), forPlace: Number(row?.forPlace ?? 0) };
}

/** The place's current assessment (approved, published or not), or null. Server-side only. */
export async function currentResults(placeId: string) {
  const [current] = await getDb()
    .select({ id: assessments.id })
    .from(assessments)
    .where(and(eq(assessments.placeId, placeId), eq(assessments.isCurrent, true)));
  return current ? { id: current.id, results: await loadResults(current.id) } : null;
}

/**
 * Saves a submission. `files` are the photos, per criterion code. They're checked (type from the
 * file's content, size, count), stored in R2 first, then everything else goes to D1 in one batch;
 * if that batch fails, the photos just stored are deleted again.
 */
export async function submitAssessment(
  user: CurrentUser, placeId: string, input: Record<string, Correction>, files: Record<string, File[]>,
) {
  const db = getDb();

  // --- Read everything first ---
  const [place] = await db.select({ id: places.id, status: places.status }).from(places).where(eq(places.id, placeId));
  if (!place || place.status !== "active") throw new SubmissionError("This place can't be assessed: it isn't on the map.");

  const counts = await pendingCounts(user.id, placeId);
  if (counts.forPlace > 0) throw new SubmissionError("You already sent an assessment of this place. It's waiting for review.");
  if (counts.total >= MAX_PENDING_PER_PERSON) {
    throw new SubmissionError("You have many assessments waiting for review. You can send more once some are checked.");
  }

  const [questionnaire, current] = await Promise.all([loadActiveQuestionnaire(), currentResults(placeId)]);
  const criteria: FormCriterion[] = questionnaire.map((c) => ({
    id: c.id,
    code: c.code,
    questions: c.questions.map((q) => ({ id: q.id, code: q.code, type: q.type, options: q.options })),
  }));

  // --- Work out what to save (pure; see submission-plan.ts) ---
  const plan = planSubmission({
    criteria,
    current: current?.results ?? null,
    mandatory: questionnaire.filter((c) => c.isMandatory).map((c) => c.code),
    answers: input,
    photoCounts: Object.fromEntries(Object.entries(files).map(([code, list]) => [code, list.length])),
  });

  // --- Check the photo files themselves ---
  const now = new Date();
  const assessmentId = crypto.randomUUID();
  const submissionId = crypto.randomUUID();
  const uploads: { key: string; body: Uint8Array; contentType: string; row: typeof photos.$inferInsert }[] = [];
  for (const [code, list] of Object.entries(files)) {
    if (list.length > MAX_PHOTOS_PER_CRITERION) throw new SubmissionError("At most 3 photos per criterion.");
    for (const [index, file] of list.entries()) {
      if (file.size === 0 || file.size > MAX_PHOTO_BYTES) throw new SubmissionError("Each photo can be at most 3 MB.");
      const body = new Uint8Array(await file.arrayBuffer());
      const type = detectPhotoType(body);
      if (!type) throw new SubmissionError("Only photos (JPEG, PNG or WebP) can be added.");
      const key = `submissions/${submissionId}/${code}-${index + 1}.${type.extension}`;
      uploads.push({
        key,
        body,
        contentType: type.contentType,
        row: { criterionResultId: plan.resultIdByCode[code], r2Key: key, position: index + 1, uploadedBy: user.id, createdAt: now },
      });
    }
  }

  // --- Store the photos (private bucket; shown only through /photos/<id>, which checks access) ---
  const bucket = getCloudflareContext().env.PHOTOS;
  await Promise.all(uploads.map((u) => bucket.put(u.key, u.body, { httpMetadata: { contentType: u.contentType } })));
  const removeUploads = () => Promise.all(uploads.map((u) => bucket.delete(u.key))).catch(() => undefined);

  // --- Then save everything else in one batch ---

  // If a second click (or a second tab) saved a submission of this place at the same moment,
  // or the person went over the limit, table_name becomes NULL, the NOT NULL rule fails and D1
  // cancels the WHOLE batch: nothing half-saved, no duplicate.
  const tableNameIfAllowed = sql`(SELECT 'submissions' WHERE
    (SELECT count(*) FROM submissions s JOIN assessments a ON a.id = s.assessment_id
      WHERE s.submitted_by = ${user.id} AND s.status = 'pending' AND a.place_id = ${placeId}) = 1
    AND (SELECT count(*) FROM submissions s
      WHERE s.submitted_by = ${user.id} AND s.status = 'pending') <= ${MAX_PENDING_PER_PERSON})`;

  const statements: BatchItem<"sqlite">[] = [
    db.insert(assessments).values({ id: assessmentId, placeId, origin: "user_submission", isCurrent: false, createdAt: now }),
    db.insert(changeLog).values({
      tableName: "assessments",
      recordId: assessmentId,
      action: "insert",
      newRow: { place_id: placeId, origin: "user_submission", criteria: plan.criteria, photos: uploads.length },
      changedBy: user.id,
      changedAt: now,
    }),
  ];
  for (const part of chunks(plan.results, 5)) {
    statements.push(db.insert(criterionResults).values(part.map((r) => ({ ...r, assessmentId, createdAt: now }))));
  }
  for (const part of chunks(plan.answers, 4)) statements.push(db.insert(answers).values(part));
  for (const part of chunks(uploads.map((u) => u.row), 6)) statements.push(db.insert(photos).values(part));
  statements.push(
    db.insert(submissions).values({
      id: submissionId,
      assessmentId,
      kind: plan.kind,
      status: "pending",
      submittedBy: user.id,
      submittedAt: now,
    }),
    db.insert(changeLog).values({
      tableName: tableNameIfAllowed,
      recordId: submissionId,
      action: "insert",
      newRow: { status: "pending", kind: plan.kind, assessment_id: assessmentId },
      changedBy: user.id,
      changedAt: now,
    }),
    // Rule-based suggestion for the reviewer (hard rule 6: a suggestion, never published data).
    db.insert(scoreSuggestions).values({
      submissionId,
      strategy: "rules",
      level: plan.suggestion.level,
      explanation: { reasons: plan.suggestion.reasons, notes: plan.suggestion.notes },
      createdAt: now,
    }),
  );

  try {
    await db.batch(statements as [BatchItem<"sqlite">, ...BatchItem<"sqlite">[]]);
  } catch (error) {
    console.error("Submission batch failed", error);
    await removeUploads(); // nothing was saved, so the photos would belong to nothing
    if (/constraint/i.test(String(error instanceof Error ? `${error.message} ${error.cause ?? ""}` : error))) {
      throw new SubmissionError("You already sent an assessment of this place. It's waiting for review.");
    }
    throw error;
  }
  return { submissionId };
}

/** Splits rows so each INSERT stays under D1's limit of 100 values per statement. */
function chunks<T>(rows: T[], columns: number): T[][] {
  const size = Math.floor(100 / columns);
  return Array.from({ length: Math.ceil(rows.length / size) }, (_, i) => rows.slice(i * size, (i + 1) * size));
}

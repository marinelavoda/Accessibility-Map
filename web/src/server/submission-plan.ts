// Works out WHAT a person's "Assess this place" form saves, without touching the database.
// ./submissions.ts loads the data, calls planSubmission(), then saves the plan in one batch.
// Pure, so the rules can be tested directly (test/submission.test.mts).
//
// From docs/decisions.md ("Submissions and review"):
//   - a person can assess some or all criteria;
//   - for a place that already has an assessment, the submission is an UPDATE and covers only
//     the criteria whose answers really changed (unchanged ones are dropped);
//   - nothing is published here: the submission waits for a reviewer (hard rule 3).

import { MAX_PHOTOS_PER_CRITERION, photoNeeded } from "../lib/photo-rules.ts";
import { levelFromMainAnswer, suggestLevel, type AnswerMap, type ResultLevel, type Suggestion } from "../lib/scoring.ts";
import { ApprovalError, sameValue, valueFromCorrection, type Correction, type QuestionInfo, type StoredResult } from "./approval-plan.ts";

/** A criterion people can answer now (active criteria with their active questions). */
export type FormCriterion = { id: string; code: string; questions: QuestionInfo[] };

export type SubmissionInput = {
  criteria: FormCriterion[];
  /** The place's current assessment, or null if it has none (then this is a first assessment). */
  current: StoredResult[] | null;
  mandatory: string[];
  /** The person's answers: criterion code -> answers. Criteria left out are "not assessed". */
  answers: Record<string, Correction>;
  /** How many photos came with each criterion (criterion code -> count). */
  photoCounts: Record<string, number>;
  newId?: () => string;
};

export class SubmissionError extends Error {}

export function planSubmission(input: SubmissionInput) {
  const newId = input.newId ?? (() => crypto.randomUUID());
  const byCode = new Map(input.criteria.map((c) => [c.code, c]));
  const currentByCode = new Map((input.current ?? []).map((r) => [r.criterionCode, r]));

  const results: { id: string; criterionId: string; level: ResultLevel }[] = [];
  const answerRows: { id: string; criterionResultId: string; questionId: string; value: string | string[] }[] = [];
  const submitted: AnswerMap = {};
  const resultIdByCode: Record<string, string> = {};

  for (const [code, answer] of Object.entries(input.answers)) {
    const criterion = byCode.get(code);
    if (!criterion) throw new SubmissionError("One of the criteria can't be answered any more. Reload the page and try again.");

    // Checks every answer against its question (unknown options, missing main answer, too-long notes).
    let values: { question: QuestionInfo; value: string | string[] | undefined }[];
    try {
      values = criterion.questions.map((question) => ({ question, value: valueFromCorrection(question, answer) }));
    } catch (error) {
      if (error instanceof ApprovalError) throw new SubmissionError(error.message);
      throw error;
    }

    // An update covers only what changed: drop criteria answered exactly as they are now.
    const current = currentByCode.get(code);
    if (current) {
      const unchanged = values.every(({ question, value }) =>
        sameValue(current.answers.find((a) => a.questionId === question.id)?.value, value),
      );
      if (unchanged) continue;
    }

    const main = values.find(({ question }) => question.code === "main")!.value as string;
    const details = values.find(({ question }) => question.type === "checkboxes")?.value as string[] | undefined;
    // Photos: 1–3 for a real answer; none needed for "Not needed", "No public toilet", "N/A".
    const photos = input.photoCounts[code] ?? 0;
    if (photos > MAX_PHOTOS_PER_CRITERION) throw new SubmissionError("At most 3 photos per criterion.");
    if (photos === 0 && photoNeeded(main)) throw new SubmissionError("Add at least one photo to every criterion you answered.");

    const resultId = newId();
    resultIdByCode[code] = resultId;
    const level = levelFromMainAnswer(main);
    results.push({ id: resultId, criterionId: criterion.id, level });
    for (const { question, value } of values) {
      if (value !== undefined) answerRows.push({ id: newId(), criterionResultId: resultId, questionId: question.id, value });
    }
    submitted[code] = { level, main, details };
  }

  // Photos must belong to a criterion that is being sent (not to one dropped as unchanged).
  for (const [code, count] of Object.entries(input.photoCounts)) {
    if (count > 0 && !resultIdByCode[code]) {
      throw new SubmissionError("Some photos belong to a criterion you didn't change. Remove them, or change that answer.");
    }
  }

  if (results.length === 0) {
    throw new SubmissionError(
      input.current
        ? "Your answers are the same as the ones we already have for this place. Change at least one answer before sending."
        : "Answer at least one criterion before sending.",
    );
  }

  // The suggestion for the assessment as it would be after approval (same as the review page):
  // the current assessment's other criteria plus the submitted ones.
  const merged: AnswerMap = {};
  for (const r of input.current ?? []) {
    const questions = byCode.get(r.criterionCode)?.questions ?? [];
    const valueOf = (q?: QuestionInfo) => (q ? r.answers.find((a) => a.questionId === q.id)?.value : undefined);
    const main = valueOf(questions.find((q) => q.code === "main"));
    merged[r.criterionCode] = {
      level: r.level,
      main: typeof main === "string" ? main : undefined,
      details: valueOf(questions.find((q) => q.type === "checkboxes")) as string[] | undefined,
    };
  }
  Object.assign(merged, submitted);
  const suggestion: Suggestion = suggestLevel(merged, input.mandatory);

  return {
    kind: input.current ? ("update" as const) : ("first_assessment" as const),
    results,
    answers: answerRows,
    criteria: Object.keys(submitted),
    /** criterion code -> the new result's id, to attach the photos to. */
    resultIdByCode,
    suggestion,
  };
}

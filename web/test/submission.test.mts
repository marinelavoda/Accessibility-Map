// Run with `npm test`. What "Assess this place" saves (src/server/submission-plan.ts).

import assert from "node:assert/strict";
import { test } from "node:test";
import type { QuestionInfo, StoredResult } from "../src/server/approval-plan.ts";
import { planSubmission, SubmissionError, type FormCriterion } from "../src/server/submission-plan.ts";

const MANDATORY = ["access_until_entering", "ramp", "entrance_doors", "interior_space", "adapted_toilet", "designated_parking"];

/** A criterion with a main question (yes/no/not_needed), optional checkboxes and notes. */
function criterion(code: string, checkboxes?: string[]): FormCriterion {
  const questions: QuestionInfo[] = [
    { id: `${code}.main`, code: "main", type: "choice", options: [{ code: "yes" }, { code: "no" }, { code: "not_needed" }] },
  ];
  if (checkboxes) questions.push({ id: `${code}.barriers`, code: "barriers", type: "checkboxes", options: checkboxes.map((c) => ({ code: c })) });
  questions.push({ id: `${code}.notes`, code: "notes", type: "text", options: null });
  return { id: `crit_${code}`, code, questions };
}

const CRITERIA = [criterion("access_until_entering", ["stairs", "curb"]), criterion("ramp"), criterion("entrance_doors"), criterion("elevator")];

let n = 0;
const newId = () => `id${++n}`;

test("first assessment: only answered criteria are saved, levels come from the main answer", () => {
  const plan = planSubmission({
    criteria: CRITERIA,
    current: null,
    mandatory: MANDATORY,
    answers: {
      access_until_entering: { main: "no", details: ["stairs"], notes: "  two steps " },
      ramp: { main: "not_needed" },
    },
    newId,
  });
  assert.equal(plan.kind, "first_assessment");
  assert.deepEqual(plan.criteria, ["access_until_entering", "ramp"]);
  assert.deepEqual(
    plan.results.map((r) => [r.criterionId, r.level]),
    [
      ["crit_access_until_entering", "inaccessible"],
      ["crit_ramp", "not_applicable"],
    ],
  );
  // main + barriers + trimmed notes for the first; main only for the ramp (empty answers aren't stored)
  assert.deepEqual(
    plan.answers.map((a) => [a.questionId, a.value]),
    [
      ["access_until_entering.main", "no"],
      ["access_until_entering.barriers", ["stairs"]],
      ["access_until_entering.notes", "two steps"],
      ["ramp.main", "not_needed"],
    ],
  );
  // Every answer belongs to one of the new results.
  const resultIds = new Set(plan.results.map((r) => r.id));
  assert.ok(plan.answers.every((a) => resultIds.has(a.criterionResultId)));
  assert.ok(["accessible", "partial", "inaccessible"].includes(plan.suggestion.level));
});

test("nothing answered -> refused", () => {
  assert.throws(() => planSubmission({ criteria: CRITERIA, current: null, mandatory: MANDATORY, answers: {}, newId }), SubmissionError);
});

test("answers are checked against the questions", () => {
  const bad = (answers: Record<string, { main?: string; details?: string[]; notes?: string }>) =>
    assert.throws(() => planSubmission({ criteria: CRITERIA, current: null, mandatory: MANDATORY, answers, newId }), SubmissionError);
  bad({ ramp: { main: "maybe" } }); // not one of the options
  bad({ ramp: { details: [] } }); // no main answer
  bad({ access_until_entering: { main: "no", details: ["lava"] } }); // unknown checkbox
  bad({ ramp: { main: "yes", notes: "x".repeat(2001) } }); // notes too long
  bad({ adapted_toilet: { main: "yes" } }); // not an active criterion
});

test("update: criteria answered exactly as they are now are dropped", () => {
  const current: StoredResult[] = [
    {
      id: "r1",
      criterionId: "crit_ramp",
      criterionCode: "ramp",
      level: "accessible",
      answers: [{ id: "a1", questionId: "ramp.main", value: "yes" }],
      photos: [],
    },
    {
      id: "r2",
      criterionId: "crit_entrance_doors",
      criterionCode: "entrance_doors",
      level: "accessible",
      answers: [{ id: "a2", questionId: "entrance_doors.main", value: "yes" }],
      photos: [],
    },
  ];
  const plan = planSubmission({
    criteria: CRITERIA,
    current,
    mandatory: MANDATORY,
    answers: { ramp: { main: "yes" }, entrance_doors: { main: "no" } },
    newId,
  });
  assert.equal(plan.kind, "update");
  assert.deepEqual(plan.criteria, ["entrance_doors"]);
  assert.equal(plan.results.length, 1);
  assert.equal(plan.results[0].level, "inaccessible");

  // Only unchanged answers -> nothing to send.
  assert.throws(
    () => planSubmission({ criteria: CRITERIA, current, mandatory: MANDATORY, answers: { ramp: { main: "yes" } }, newId }),
    SubmissionError,
  );
});

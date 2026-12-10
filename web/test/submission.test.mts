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
    photoCounts: { access_until_entering: 1 },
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
  assert.throws(() => planSubmission({ criteria: CRITERIA, current: null, mandatory: MANDATORY, photoCounts: {}, answers: {}, newId }), SubmissionError);
});

test("answers are checked against the questions", () => {
  const bad = (answers: Record<string, { main?: string; details?: string[]; notes?: string }>) =>
    assert.throws(() => planSubmission({ criteria: CRITERIA, current: null, mandatory: MANDATORY, photoCounts: { ramp: 1, access_until_entering: 1, adapted_toilet: 1 }, answers, newId }), SubmissionError);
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
    photoCounts: { entrance_doors: 1 },
    answers: { ramp: { main: "yes" }, entrance_doors: { main: "no" } },
    newId,
  });
  assert.equal(plan.kind, "update");
  assert.deepEqual(plan.criteria, ["entrance_doors"]);
  assert.equal(plan.results.length, 1);
  assert.equal(plan.results[0].level, "inaccessible");

  // Only unchanged answers -> nothing to send.
  assert.throws(
    () => planSubmission({ criteria: CRITERIA, current, mandatory: MANDATORY, photoCounts: {}, answers: { ramp: { main: "yes" } }, newId }),
    SubmissionError,
  );
});

test("photos: needed for real answers, not for 'not needed'; at most 3; only for criteria being sent", () => {
  const plan = (answers: Record<string, { main: string }>, photoCounts: Record<string, number>) =>
    planSubmission({ criteria: CRITERIA, current: null, mandatory: MANDATORY, answers, photoCounts, newId });

  assert.throws(() => plan({ entrance_doors: { main: "yes" } }, {}), /at least one photo/);
  assert.throws(() => plan({ entrance_doors: { main: "yes" } }, { entrance_doors: 4 }), /At most 3/);
  assert.throws(() => plan({ entrance_doors: { main: "yes" } }, { entrance_doors: 1, ramp: 1 }), /didn't change/);
  // "Not needed" needs no photo (one is still allowed).
  assert.doesNotThrow(() => plan({ ramp: { main: "not_needed" } }, {}));
  assert.doesNotThrow(() => plan({ ramp: { main: "not_needed" } }, { ramp: 1 }));

  const ok = plan({ entrance_doors: { main: "no" } }, { entrance_doors: 3 });
  assert.equal(ok.resultIdByCode.entrance_doors, ok.results[0].id);
});

test("photo files are recognised by their content, not their name", async () => {
  const { detectPhotoType } = await import("../src/lib/photo-rules.ts");
  assert.equal(detectPhotoType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0]))?.contentType, "image/jpeg");
  assert.equal(detectPhotoType(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))?.extension, "png");
  const webp = new TextEncoder().encode("RIFF\0\0\0\0WEBPVP8 ");
  assert.equal(detectPhotoType(webp)?.contentType, "image/webp");
  assert.equal(detectPhotoType(new TextEncoder().encode("<html><script>")), null);
  assert.equal(detectPhotoType(new TextEncoder().encode("%PDF-1.7")), null);
});

test("who may see a photo", async () => {
  const { canSeePhoto } = await import("../src/lib/photo-rules.ts");
  const pending = { isCurrent: false, isPublic: false, uploadedBy: "ana" };
  const published = { isCurrent: true, isPublic: true, uploadedBy: "ana" };
  const unpublishedPlace = { isCurrent: true, isPublic: false, uploadedBy: "ana" };

  assert.equal(canSeePhoto(published, null), true); // anyone
  assert.equal(canSeePhoto(pending, null), false); // a visitor never sees pending photos
  assert.equal(canSeePhoto(unpublishedPlace, null), false); // nor those of a "Not yet rated" place
  assert.equal(canSeePhoto(pending, { id: "bob", role: "user" }), false); // nor another user
  assert.equal(canSeePhoto(pending, { id: "ana", role: "user" }), true); // the person who took it
  assert.equal(canSeePhoto(pending, { id: "rev", role: "reviewer" }), true);
  assert.equal(canSeePhoto(pending, { id: "adm", role: "admin" }), true);
  // isPublic alone isn't enough: an old (no longer current) assessment's photo stays private.
  assert.equal(canSeePhoto({ isCurrent: false, isPublic: true, uploadedBy: null }, null), false);
});

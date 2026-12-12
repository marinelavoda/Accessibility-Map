"use client";

// The review form: the submitted answers (editable, to correct them), what is published now,
// the suggested level (recalculated as you correct), and the Approve / Reject buttons.
// The server checks and recalculates everything again on Approve; nothing here is trusted.

import { useActionState, useEffect, useMemo, useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CriterionFields, type CriterionOption, type CriterionQuestions, type CriterionValue } from "@/components/criterion-fields";
import { useT } from "@/components/lang-provider";
import { PhotoThumbs } from "@/components/photo-thumbs";
import {
  LEVEL_LABELS,
  RESULT_LABELS,
  LEVELS,
  levelFromMainAnswer,
  SUGGESTION_LABELS,
  suggestLevel,
  type AnswerMap,
  type Level,
  type Suggestion,
} from "@/lib/scoring";
import { approve, openSubmission, reject, type DecisionState } from "./actions";

type Option = CriterionOption;

/** One criterion of the submission, as the page passes it in. */
export type ReviewCriterion = CriterionQuestions & {
  mandatory: boolean;
  submitted: { main: string; details: string[]; notes: string };
  /** What the place's current (published) assessment says, for comparison. */
  current: { main: string | null; details: string[]; notes: string; level: string } | null;
  photoIds: string[];
};

type Answers = CriterionValue;

export function ReviewForm({
  submissionId,
  criteria,
  unchanged,
  mandatory,
  storedSuggestion,
  canDecide,
}: {
  submissionId: string;
  criteria: ReviewCriterion[];
  /** The current assessment's criteria that this submission doesn't touch (kept on approval). */
  unchanged: AnswerMap;
  mandatory: string[];
  storedSuggestion: Suggestion | null;
  canDecide: boolean;
}) {
  const t = useT();
  const [answers, setAnswers] = useState<Record<string, Answers>>(() =>
    Object.fromEntries(criteria.map((c) => [c.code, c.submitted])),
  );
  const [chosenLevel, setChosenLevel] = useState<Level | null>(null);
  const [approveState, approveAction, approving] = useActionState<DecisionState, FormData>(approve, null);
  const [rejectState, rejectAction, rejecting] = useActionState<DecisionState, FormData>(reject, null);

  // Tell other reviewers this submission is open ("opened by … minutes ago").
  useEffect(() => {
    if (canDecide) openSubmission(submissionId);
  }, [canDecide, submissionId]);

  // The suggestion for the assessment as it would be after approval: corrected answers + unchanged criteria.
  const live = useMemo(() => {
    const merged: AnswerMap = { ...unchanged };
    for (const [code, a] of Object.entries(answers)) {
      merged[code] = { level: levelFromMainAnswer(a.main), main: a.main, details: a.details };
    }
    return suggestLevel(merged, mandatory);
  }, [answers, unchanged, mandatory]);

  const level = chosenLevel ?? live.level; // follows the suggestion until the reviewer picks a level
  const corrected = (c: ReviewCriterion) => JSON.stringify(answers[c.code]) !== JSON.stringify(c.submitted);
  const anyCorrected = criteria.some(corrected);
  const update = (code: string, change: Partial<Answers>) =>
    setAnswers((all) => ({ ...all, [code]: { ...all[code], ...change } }));
  const ruleLabel = (code: string) => t(SUGGESTION_LABELS[code] ?? code);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
      {/* --- Left: the criteria --- */}
      <div className="space-y-4">
        {criteria.map((c) => (
          <Card key={c.code}>
            <CardHeader>
              <CardTitle className="flex flex-wrap items-center gap-2">
                {c.name}
                {c.mandatory && <Badge variant="outline">{t("Mandatory")}</Badge>}
                {corrected(c) && <Badge variant="secondary">{t("Corrected")}</Badge>}
              </CardTitle>
            </CardHeader>
            <CardContent className={canDecide ? "grid gap-4 md:grid-cols-2" : ""}>
              <fieldset disabled={!canDecide} className="space-y-3">
                <legend className="mb-2 text-sm font-medium">{canDecide ? t("Submitted (you can correct it)") : t("Saved answers")}</legend>
                <CriterionFields
                  criterion={c}
                  value={answers[c.code]}
                  onChange={(change) => update(c.code, change)}
                  mark={corrected(c) ? { code: c.submitted.main, label: t("(submitted)") } : undefined}
                />
                {c.photoIds.length === 0 ? (
                  <p className="text-sm text-muted-foreground">{t("No photos.")}</p>
                ) : (
                  <PhotoThumbs ids={c.photoIds} alt={(n) => t("Photo {n} for {name}", { n, name: c.name })} />
                )}
              </fieldset>

              {/* Only while deciding: once approved, this assessment IS what's published. */}
              {canDecide && (
              <div className="space-y-1 rounded-lg bg-muted/50 p-3 text-sm">
                <div className="font-medium">{t("Published now")}</div>
                {c.current ? (
                  <>
                    <div>{c.current.main ? optionLabel(c.mainOptions, c.current.main) : t("Level only: {level}", { level: t(RESULT_LABELS[c.current.level as keyof typeof RESULT_LABELS] ?? c.current.level) })}</div>
                    {c.current.details.length > 0 && c.details && (
                      <div className="text-muted-foreground">{c.current.details.map((d) => optionLabel(c.details!.options, d)).join(", ")}</div>
                    )}
                    {c.current.notes && <div className="text-muted-foreground italic">“{c.current.notes}”</div>}
                  </>
                ) : (
                  <div className="text-muted-foreground">{t("Not assessed yet.")}</div>
                )}
              </div>
              )}
            </CardContent>
          </Card>
        ))}

        {Object.keys(unchanged).length > 0 && (
          <p className="text-sm text-muted-foreground">
            {t("Kept from the current assessment on approval (not part of this submission): {n} other criteria.", {
              n: Object.keys(unchanged).length,
            })}
          </p>
        )}
      </div>

      {/* --- Right: suggestion and decision --- */}
      <div className="space-y-4 lg:sticky lg:top-4 lg:self-start">
        <Card>
          <CardHeader>
            <CardDescription>{t("Suggested level (rules)")}</CardDescription>
            <CardTitle className="text-xl" aria-live="polite">
              {t(LEVEL_LABELS[live.level])}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {live.reasons.length > 0 && <p>{t("Because: {reasons}.", { reasons: live.reasons.map(ruleLabel).join("; ") })}</p>}
            {live.notes.length > 0 && (
              <ul className="list-disc space-y-1 pl-5">
                {live.notes.map((n) => (
                  <li key={n}>{ruleLabel(n)}</li>
                ))}
              </ul>
            )}
            {storedSuggestion && anyCorrected && storedSuggestion.level !== live.level && (
              <p className="text-muted-foreground">
                {t("Before your corrections: {level}.", { level: t(LEVEL_LABELS[storedSuggestion.level]) })}
              </p>
            )}
          </CardContent>
        </Card>

        {canDecide && (
          <>
            <Card>
              <CardHeader>
                <CardTitle>{t("Approve")}</CardTitle>
                <CardDescription>{t("You have the final say on the level.")}</CardDescription>
              </CardHeader>
              <CardContent>
                <form action={approveAction} className="space-y-3">
                  <input type="hidden" name="submissionId" value={submissionId} />
                  <input type="hidden" name="corrections" value={JSON.stringify(answers)} />
                  <label className="grid gap-1 text-sm">
                    {t("Level")}
                    <select
                      name="level"
                      value={level}
                      onChange={(e) => setChosenLevel(e.target.value as Level)}
                      className="h-9 rounded-lg border border-input bg-transparent px-2"
                    >
                      {LEVELS.map((l) => (
                        <option key={l} value={l}>
                          {t(LEVEL_LABELS[l])}
                          {l === live.level ? t(" (suggested)") : ""}
                        </option>
                      ))}
                    </select>
                  </label>
                  {anyCorrected && <p className="text-sm text-muted-foreground">{t("Your corrections are saved with the approval.")}</p>}
                  {approveState?.error && (
                    <Alert variant="destructive" role="alert">
                      <AlertDescription>{approveState.error}</AlertDescription>
                    </Alert>
                  )}
                  <Button type="submit" className="w-full" disabled={approving || rejecting}>
                    {approving ? t("Approving…") : t("Approve")}
                  </Button>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>{t("Reject")}</CardTitle>
                <CardDescription>{t("Nothing is published. The reason is saved for the contributor.")}</CardDescription>
              </CardHeader>
              <CardContent>
                <form action={rejectAction} className="space-y-3">
                  <input type="hidden" name="submissionId" value={submissionId} />
                  <label className="grid gap-1 text-sm">
                    {t("Reason (required)")}
                    <textarea
                      name="reason"
                      required
                      rows={3}
                      maxLength={1000}
                      className="rounded-lg border border-input bg-transparent px-2 py-1"
                    />
                  </label>
                  {rejectState?.error && (
                    <Alert variant="destructive" role="alert">
                      <AlertTitle>{t("Not rejected")}</AlertTitle>
                      <AlertDescription>{rejectState.error}</AlertDescription>
                    </Alert>
                  )}
                  <Button type="submit" variant="outline" className="w-full" disabled={approving || rejecting}>
                    {rejecting ? t("Rejecting…") : t("Reject")}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </div>
  );
}

function optionLabel(options: Option[], code: string) {
  return options.find((o) => o.code === code)?.label ?? code;
}

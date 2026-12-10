"use client";

// The "Assess this place" form, made for a phone held at the place. Criteria are grouped
// (getting in, inside, parking); each starts closed. The person opens only the ones they checked,
// answers, presses Done, and sends everything at the end. Only changed criteria are sent;
// the server checks everything again (nothing here is trusted).

import { startTransition, useActionState, useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CriterionFields, type CriterionQuestions, type CriterionValue } from "@/components/criterion-fields";
import { useT } from "@/components/lang-provider";
import type { T } from "@/lib/i18n";
import { photoNeeded } from "@/lib/photo-rules";
import type { ResultLevel } from "@/lib/scoring";
import { sendAssessment, type SendState } from "./actions";
import { PhotoPicker, type PickedPhoto } from "./photo-picker";

export type AssessCriterion = CriterionQuestions & {
  group: "entry" | "inside" | "parking";
  /** One of the first three criteria (the way in): enough to show "Not accessible". */
  entryPath: boolean;
  /** What the map shows now, or null. */
  onMap: CriterionValue | null;
  /** The level the map shows now; MOTIVAȚIE's imported data has a level but no answers. */
  onMapLevel: ResultLevel | null;
};

// Keys into the translation dictionary (src/lib/i18n.ts).
const GROUP_LABEL = { entry: "Getting in", inside: "Inside", parking: "Parking" } as const;
const EMPTY: CriterionValue = { main: "", details: [], notes: "" };
const RESULT_LABEL: Record<ResultLevel, string> = {
  accessible: "Accessible",
  partial: "Partially accessible",
  inaccessible: "Not accessible",
  not_applicable: "Not applicable",
};

export function AssessForm({ placeId, criteria }: { placeId: string; criteria: AssessCriterion[] }) {
  const t = useT();
  // The answers to send (changed only by "Done").
  const [answers, setAnswers] = useState<Record<string, CriterionValue>>(() =>
    Object.fromEntries(criteria.map((c) => [c.code, c.onMap ?? EMPTY])),
  );
  // Criteria open right now, with their unfinished answers.
  const [drafts, setDrafts] = useState<Record<string, CriterionValue>>({});
  // Photos per criterion: the kept ones, and those of the criteria open right now.
  const [photos, setPhotos] = useState<Record<string, PickedPhoto[]>>({});
  const [draftPhotos, setDraftPhotos] = useState<Record<string, PickedPhoto[]>>({});
  const [state, action, sending] = useActionState<SendState, FormData>(sendAssessment, null);

  const isChanged = (c: AssessCriterion) => JSON.stringify(answers[c.code]) !== JSON.stringify(c.onMap ?? EMPTY);
  const changed = criteria.filter((c) => isChanged(c) && answers[c.code].main);
  const openDrafts = Object.keys(drafts).length;
  const needsPhoto = (main: string, list: PickedPhoto[] | undefined) => photoNeeded(main) && !list?.length;
  const missingPhotos = changed.filter((c) => needsPhoto(answers[c.code].main, photos[c.code]));

  function open(c: AssessCriterion) {
    setDrafts((d) => ({ ...d, [c.code]: answers[c.code] }));
    setDraftPhotos((p) => ({ ...p, [c.code]: photos[c.code] ?? [] }));
  }
  function close(code: string) {
    setDrafts((d) => Object.fromEntries(Object.entries(d).filter(([k]) => k !== code)));
    setDraftPhotos((p) => Object.fromEntries(Object.entries(p).filter(([k]) => k !== code)));
  }
  function done(code: string) {
    setAnswers((a) => ({ ...a, [code]: drafts[code] }));
    setPhotos((p) => ({ ...p, [code]: draftPhotos[code] ?? [] }));
    close(code);
  }
  function undo(c: AssessCriterion) {
    setAnswers((a) => ({ ...a, [c.code]: c.onMap ?? EMPTY }));
    setPhotos((p) => ({ ...p, [c.code]: [] }));
  }

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    data.set("answers", JSON.stringify(Object.fromEntries(changed.map((c) => [c.code, answers[c.code]]))));
    // Photos travel with the form, named after their criterion; the server checks them again.
    for (const c of changed) for (const p of photos[c.code] ?? []) data.append(`photo:${c.code}`, p.file);
    startTransition(() => action(data));
  }

  const groups = (["entry", "inside", "parking"] as const).filter((g) => criteria.some((c) => c.group === g));

  return (
    <form onSubmit={submit} className="space-y-6">
      <input type="hidden" name="placeId" value={placeId} />

      {groups.map((group) => (
        <section key={group} className="space-y-2">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-zinc-600">{t(GROUP_LABEL[group])}</h2>
          <ul className="divide-y rounded-xl border bg-white">
            {criteria
              .filter((c) => c.group === group)
              .map((c) => {
                const draft = drafts[c.code];
                const value = answers[c.code];
                return (
                  <li key={c.code} className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-medium">{c.name}</h3>
                          {isChanged(c) && <Badge variant="secondary">{c.onMap || c.onMapLevel ? t("Changed") : t("Answered")}</Badge>}
                        </div>
                        {!draft && (
                          <div className="text-sm text-zinc-600">
                            {value.main
                              ? describe(c, value, t)
                              : c.onMapLevel
                                ? t("On the map now: {value}", { value: t(RESULT_LABEL[c.onMapLevel]) })
                                : t("Not answered")}
                            {value.notes && <div className="italic">“{value.notes}”</div>}
                            {isChanged(c) && value.main && (
                              <div>{photos[c.code]?.length ? t.n(photos[c.code].length, "photo") : photoNeeded(value.main) ? t("No photo yet") : ""}</div>
                            )}
                            {isChanged(c) && (c.onMap || c.onMapLevel) && (
                              <div>
                                {t("On the map now: {value}", {
                                  value: c.onMap ? describe(c, c.onMap, t) : t(RESULT_LABEL[c.onMapLevel!]),
                                })}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                      {!draft && (
                        <div className="flex shrink-0 flex-col items-end gap-1">
                          <Button type="button" variant="outline" onClick={() => open(c)} aria-label={`${value.main ? t("Change answer") : t("Answer")}: ${c.name}`}>
                            {value.main ? t("Change answer") : t("Answer")}
                          </Button>
                          {isChanged(c) && (
                            <Button type="button" variant="ghost" size="sm" onClick={() => undo(c)} aria-label={`${t("Undo my answer")}: ${c.name}`}>
                              {t("Undo my answer")}
                            </Button>
                          )}
                        </div>
                      )}
                    </div>

                    {draft && (
                      <div className="space-y-3 rounded-lg border bg-zinc-50 p-3">
                        <CriterionFields
                          criterion={c}
                          value={draft}
                          onChange={(change) => setDrafts((d) => ({ ...d, [c.code]: { ...d[c.code], ...change } }))}
                          mark={c.onMap ? { code: c.onMap.main, label: t("(on the map now)") } : undefined}
                        />
                        <PhotoPicker
                          criterionName={c.name}
                          photos={draftPhotos[c.code] ?? []}
                          onChange={(list) => setDraftPhotos((p) => ({ ...p, [c.code]: list }))}
                        />
                        {draft.main && needsPhoto(draft.main, draftPhotos[c.code]) && (
                          <p className="text-sm text-zinc-600">{t("Add at least one photo, then press Done.")}</p>
                        )}
                        <div className="flex gap-2">
                          <Button type="button" onClick={() => done(c.code)} disabled={!draft.main || needsPhoto(draft.main, draftPhotos[c.code])}>
                            {t("Done")}
                          </Button>
                          <Button type="button" variant="outline" onClick={() => close(c.code)}>
                            {t("Cancel")}
                          </Button>
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
          </ul>
        </section>
      ))}

      {/* Stays at the bottom of the screen while scrolling, so sending is always one tap away. */}
      <div className="fixed inset-x-0 bottom-0 border-t bg-white/95 p-3 backdrop-blur">
        <div className="mx-auto max-w-xl space-y-2">
          {state?.error && (
            <Alert variant="destructive" role="alert">
              <AlertDescription>{state.error}</AlertDescription>
            </Alert>
          )}
          <div className="flex items-center gap-3">
            <p className="flex-1 text-sm text-zinc-600" aria-live="polite">
              {openDrafts > 0
                ? t("Press Done (or Cancel) on the criteria you're answering first.")
                : changed.length === 0
                  ? t("Nothing to send yet.")
                  : missingPhotos.length > 0
                    ? t("Add photos to: {names}", { names: missingPhotos.map((c) => c.name).join(", ") })
                  : t("Criteria to send: {count}", { count: changed.length })}
            </p>
            <Button type="submit" disabled={sending || openDrafts > 0 || changed.length === 0 || missingPhotos.length > 0}>
              {sending ? t("Sending…") : t("Send for review")}
            </Button>
          </div>
        </div>
      </div>
    </form>
  );
}

/** "No (stairs, curb)": the main answer and the ticked details, in words. */
function describe(c: CriterionQuestions, value: CriterionValue, t: T): string {
  if (!value.main) return t("Not answered");
  const main = c.mainOptions.find((o) => o.code === value.main)?.label ?? value.main;
  const details = value.details.map((d) => c.details?.options.find((o) => o.code === d)?.label ?? d);
  return details.length > 0 ? `${main} (${details.join(", ")})` : main;
}

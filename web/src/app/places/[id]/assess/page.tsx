// "Assess this place" (signed-in people): answer the criteria you checked at the place.
// The answers go to the review queue; nothing on the map changes until a reviewer approves.

import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { LangToggle } from "@/components/lang-toggle";
import { signInLink } from "@/lib/after-sign-in";
import { getT } from "@/server/lang";
import { getPublicPlace } from "@/server/public-places";
import { getCurrentUser, profileIsComplete } from "@/server/require-role";
import { currentResults, loadActiveQuestionnaire, MAX_PENDING_PER_PERSON, pendingCounts } from "@/server/submissions";
import { AssessForm, type AssessCriterion } from "./assess-form";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Harta Accesibilității" };

export default async function AssessPage({ params }: PageProps<"/places/[id]/assess">) {
  const { id } = await params;
  // Not requireRole(): that sends visitors to plain /sign-in; here they should come back afterwards.
  // The server action that saves calls requireRole("user") itself.
  const user = await getCurrentUser();
  if (!user) redirect(signInLink(`/places/${id}/assess`));
  if (!profileIsComplete(user)) redirect(`/account/complete?next=${encodeURIComponent(`/places/${id}/assess`)}`);
  const t = await getT();

  const place = await getPublicPlace(id); // active places only
  if (!place) notFound();

  const counts = await pendingCounts(user.id, place.id);
  const blocked =
    counts.forPlace > 0
      ? t("You already sent an assessment of this place. It's waiting for review; you can send another once it's checked.")
      : counts.total >= MAX_PENDING_PER_PERSON
        ? t("You have many assessments waiting for review. You can send more once some are checked.")
        : null;

  let criteria: AssessCriterion[] = [];
  if (!blocked) {
    const [questionnaire, current] = await Promise.all([loadActiveQuestionnaire(), currentResults(place.id)]);
    const label = t.pick;
    // Pre-fill with what's on the map, but only when the place's level is published (hard rule 2):
    // approved answers of a place that is still "Not yet rated" stay private.
    const shown = place.level ? current : null;
    criteria = questionnaire.map((c) => {
      const main = c.questions.find((q) => q.code === "main")!;
      const details = c.questions.find((q) => q.type === "checkboxes") ?? null;
      const notes = c.questions.find((q) => q.type === "text") ?? null;
      const result = shown?.results.find((r) => r.criterionCode === c.code);
      const valueOf = (questionId: string | undefined) => result?.answers.find((a) => a.questionId === questionId)?.value;
      const onMap = valueOf(main.id);
      return {
        code: c.code,
        name: label(c.name),
        group: c.group,
        entryPath: ["access_until_entering", "ramp", "entrance_doors"].includes(c.code),
        mainOptions: (main.options ?? []).map((o) => ({ code: o.code, label: label(o.label) })),
        details: details
          ? { code: details.code, prompt: label(details.prompt), options: (details.options ?? []).map((o) => ({ code: o.code, label: label(o.label) })) }
          : null,
        hasNotes: Boolean(notes),
        onMapLevel: result?.level ?? null,
        onMap:
          typeof onMap === "string"
            ? { main: onMap, details: (valueOf(details?.id) as string[] | undefined) ?? [], notes: String(valueOf(notes?.id) ?? "") }
            : null,
      };
    });
  }

  return (
    <div className="min-h-dvh bg-zinc-50 font-sans">
      <header className="flex items-center gap-3 border-b bg-white px-4 py-2">
        <Link href="/" className="text-lg font-semibold tracking-tight">
          Harta Accesibilității
        </Link>
        <LangToggle className="ml-auto flex gap-1" />
      </header>

      <main className="mx-auto max-w-xl space-y-4 p-4 pb-28">
        <Link href={`/?place=${place.id}`} className="inline-block text-sm text-zinc-700 underline">
          {t("← Back to the map")}
        </Link>
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold leading-tight">{t("Assess this place")}</h1>
          <p className="text-zinc-700">
            <span className="font-medium">{place.name}</span>
            {place.address ? ` · ${place.address}` : ""}
          </p>
        </div>

        {blocked ? (
          <div className="rounded-lg border bg-white p-4 text-sm">{blocked}</div>
        ) : (
          <>
            <p className="rounded-lg border border-zinc-200 bg-white p-3 text-sm">
              {t("You can assess the whole place or only part of it, for example only the entrance. Photos are optional, but they help us check your answers faster.")}
            </p>
            <p className="text-sm text-zinc-600">
              {place.level
                ? t("Below is what the map shows now. Open only the criteria that are different from what you saw, and correct them.")
                : t("Answer the criteria you checked; you can leave the others out. The way in (the first three) matters most.")}{" "}
              {t("A MOTIVAȚIE reviewer checks every assessment before it appears on the map.")}
            </p>
            <AssessForm placeId={place.id} criteria={criteria} />
          </>
        )}
      </main>
    </div>
  );
}

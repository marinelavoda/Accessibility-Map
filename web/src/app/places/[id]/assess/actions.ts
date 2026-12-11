"use server";

// "Send for review" on the Assess this place page. requireRole("user") comes first (hard rule 1):
// anyone can send a request to a server action, so this check is what counts.

import { redirect } from "next/navigation";
import type { Correction } from "@/server/approval-plan";
import { getT } from "@/server/lang";
import { profileIsComplete, requireRole } from "@/server/require-role";
import { submitAssessment, SubmissionError } from "@/server/submissions";

export type SendState = { error: string } | null;

export async function sendAssessment(_previous: SendState, form: FormData): Promise<SendState> {
  const user = await requireRole("user");
  const t = await getT();
  if (!profileIsComplete(user)) return { error: t("Complete your profile first (first name, last name, username).") };
  const placeId = String(form.get("placeId") ?? "");

  let answers: Record<string, Correction>;
  try {
    answers = JSON.parse(String(form.get("answers") ?? "{}"));
    if (typeof answers !== "object" || answers === null || Array.isArray(answers)) throw new Error("not an object");
  } catch {
    return { error: t("The answers couldn't be read. Reload the page and try again.") };
  }

  // Photos arrive as files named "photo:<criterion code>" (see assess-form.tsx).
  const files: Record<string, File[]> = Object.create(null); // no inherited keys like "__proto__"
  for (const [name, value] of form.entries()) {
    if (!name.startsWith("photo:") || typeof value === "string") continue;
    const code = name.slice("photo:".length);
    (files[code] ??= []).push(value);
  }

  try {
    await submitAssessment(user, placeId, answers, files);
  } catch (error) {
    if (error instanceof SubmissionError) return { error: t(error.message) };
    throw error;
  }
  redirect(`/places/${encodeURIComponent(placeId)}/assess/sent`);
}

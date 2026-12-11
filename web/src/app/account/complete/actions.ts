"use server";

// "Save" on Complete your profile. requireRole("user") comes first (hard rule 1).

import { redirect } from "next/navigation";
import { safeNext } from "@/lib/after-sign-in";
import { getT } from "@/server/lang";
import { completeProfile, ProfileError } from "@/server/profile";
import { requireRole } from "@/server/require-role";

export type ProfileState = { error: string } | null;

export async function saveProfile(_previous: ProfileState, form: FormData): Promise<ProfileState> {
  const user = await requireRole("user");
  const t = await getT();
  try {
    await completeProfile(user, {
      firstName: String(form.get("firstName") ?? ""),
      lastName: String(form.get("lastName") ?? ""),
      username: String(form.get("username") ?? ""),
    });
  } catch (error) {
    if (error instanceof ProfileError) return { error: t(error.message) };
    throw error;
  }
  redirect(safeNext(form.get("next")) ?? "/account");
}

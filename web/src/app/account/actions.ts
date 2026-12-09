"use server";

import { redirect } from "next/navigation";
import { AccountError, deleteOwnAccount } from "@/server/account";
import { getT } from "@/server/lang";
import { requireRole } from "@/server/require-role";

export type DeleteState = { error: string } | null;

/** "Delete my account": the person must type their own email to confirm. */
export async function deleteAccount(_prev: DeleteState, form: FormData): Promise<DeleteState> {
  const user = await requireRole("user"); // hard rule 1: first, before anything else
  const t = await getT();

  const typed = String(form.get("confirmEmail") ?? "").trim().toLowerCase();
  if (typed !== user.email.toLowerCase()) return { error: t("Type your email exactly as shown to confirm.") };

  try {
    await deleteOwnAccount(user);
  } catch (error) {
    if (error instanceof AccountError) return { error: t(error.message) };
    throw error;
  }
  redirect("/account/deleted");
}

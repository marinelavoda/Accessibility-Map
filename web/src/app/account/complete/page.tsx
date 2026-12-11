// Complete your profile: asks for what an older or Google account is missing (first name, last name,
// username) before the person can assess places. ?next= is where to go afterwards.

import Link from "next/link";
import { redirect } from "next/navigation";
import { LangToggle } from "@/components/lang-toggle";
import { safeNext, signInLink } from "@/lib/after-sign-in";
import { getT } from "@/server/lang";
import { getCurrentUser, profileIsComplete } from "@/server/require-role";
import { ProfileForm } from "./profile-form";

export const dynamic = "force-dynamic";

export default async function CompleteProfilePage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next);
  const user = await getCurrentUser();
  if (!user) redirect(signInLink(`/account/complete${next ? `?next=${encodeURIComponent(next)}` : ""}`));
  if (profileIsComplete(user)) redirect(next ?? "/account");
  const t = await getT();

  return (
    <div className="min-h-dvh bg-zinc-50 font-sans">
      <header className="flex items-center gap-3 border-b bg-white px-4 py-2">
        <Link href="/" className="text-lg font-semibold tracking-tight">
          Harta Accesibilității
        </Link>
        <LangToggle className="ml-auto flex gap-1" />
      </header>
      <main className="mx-auto max-w-sm space-y-4 p-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold">{t("Complete your profile")}</h1>
          <p className="text-sm text-zinc-600">{t("Before you assess places, please add your first and last name and choose a username.")}</p>
        </div>
        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <ProfileForm firstName={user.firstName ?? ""} lastName={user.lastName ?? ""} needsUsername={!user.username} next={next} />
        </div>
      </main>
    </div>
  );
}

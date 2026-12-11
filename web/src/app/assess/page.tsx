// "Assess a place": the way in from the map's big button. First find the place (near me, or by
// search), then the assessment form (/places/<id>/assess) takes over.

import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LangToggle } from "@/components/lang-toggle";
import { signInLink } from "@/lib/after-sign-in";
import { getT } from "@/server/lang";
import { getCurrentUser, profileIsComplete } from "@/server/require-role";
import { FindPlace } from "./find-place";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Harta Accesibilității" };

export default async function AssessStartPage() {
  // Sign in first, then come back here (the form itself also checks, and its action calls requireRole).
  const user = await getCurrentUser();
  if (!user) redirect(signInLink("/assess"));
  if (!profileIsComplete(user)) redirect(`/account/complete?next=${encodeURIComponent("/assess")}`);
  const t = await getT();

  return (
    <div className="min-h-dvh bg-zinc-50 font-sans">
      <header className="flex items-center gap-3 border-b bg-white px-4 py-2">
        <Link href="/" className="text-lg font-semibold tracking-tight">
          Harta Accesibilității
        </Link>
        <LangToggle className="ml-auto flex gap-1" />
      </header>
      <main className="mx-auto max-w-xl space-y-5 p-4">
        <Link href="/" className="inline-block text-sm text-zinc-700 underline">
          {t("← Back to the map")}
        </Link>
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold">{t("Assess a place")}</h1>
          <p className="text-zinc-600">{t("Which place are you at? Find it near you, or search for it.")}</p>
        </div>
        <FindPlace />
        <p className="text-sm text-zinc-500">
          {t("Can't find the place? Only places already on the map can be assessed. Tell MOTIVAȚIE which place is missing, and they'll add it.")}
        </p>
      </main>
    </div>
  );
}

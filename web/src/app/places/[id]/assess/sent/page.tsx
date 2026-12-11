// Shown after "Send for review": what happens next. Public on purpose (it shows only the place's name).

import Link from "next/link";
import { notFound } from "next/navigation";
import { LangToggle } from "@/components/lang-toggle";
import { getT } from "@/server/lang";
import { getPublicPlace } from "@/server/public-places";

export const dynamic = "force-dynamic";

export default async function SentPage({ params }: PageProps<"/places/[id]/assess/sent">) {
  const { id } = await params;
  const t = await getT();
  const place = await getPublicPlace(id);
  if (!place) notFound();

  return (
    <div className="min-h-dvh bg-zinc-50 font-sans">
      <header className="flex items-center gap-3 border-b bg-white px-4 py-2">
        <Link href="/" className="text-lg font-semibold tracking-tight">
          Harta Accesibilității
        </Link>
        <LangToggle className="ml-auto flex gap-1" />
      </header>
      <main className="mx-auto max-w-xl space-y-4 p-4">
        <div className="space-y-3 rounded-2xl bg-white p-5 shadow-sm" role="status">
          <h1 className="text-2xl font-semibold">{t("Thank you!")}</h1>
          <p>
            {t("Your assessment of {place} was sent.", { place: place.name })}{" "}
            {t("A MOTIVAȚIE reviewer will check the answers. The map changes only after they're approved.")}
          </p>
        </div>
        <div className="flex flex-wrap gap-4 text-sm">
          <Link href={`/?place=${place.id}`} className="underline">
            {t("Back to the place")}
          </Link>
          <Link href="/account" className="underline">
            {t("See my assessments")}
          </Link>
          <Link href="/assess" className="underline">
            {t("Assess another place")}
          </Link>
        </div>
      </main>
    </div>
  );
}

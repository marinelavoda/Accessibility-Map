// One place on its own page: the link people share. Same content as the panel on the map.

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LangToggle } from "@/components/lang-toggle";
import { PlaceDetails } from "@/components/place-details";
import { getPublicPlace } from "@/server/public-places";
import { getT } from "@/server/lang";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const place = await getPublicPlace((await params).id);
  return { title: place ? `${place.name} · Harta Accesibilității` : "Harta Accesibilității" };
}

export default async function PlacePage({ params }: Props) {
  const t = await getT();
  const place = await getPublicPlace((await params).id);
  if (!place) notFound(); // missing, hidden or gone from OpenStreetMap

  return (
    <div className="min-h-dvh bg-zinc-50 font-sans">
      <header className="flex items-center gap-3 border-b bg-white px-4 py-2">
        <Link href="/" className="text-lg font-semibold tracking-tight">
          Harta Accesibilității
        </Link>
        <LangToggle className="ml-auto flex gap-1" />
      </header>
      <main className="mx-auto max-w-xl space-y-4 p-4">
        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <PlaceDetails place={place} t={t} />
        </div>
        <Link href={`/?place=${place.id}`} className="inline-block text-sm text-zinc-700 underline">
          {t("Show on the map")}
        </Link>
      </main>
    </div>
  );
}

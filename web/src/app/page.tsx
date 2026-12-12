// The public website's home: the map. A place opens in a panel over the map (?place=<id>),
// so the map stays where it is; /places/<id> shows the same place on its own page (for sharing).

import Link from "next/link";
import { LangToggle } from "@/components/lang-toggle";
import { PlaceDetails } from "@/components/place-details";
import { PlaceSearch } from "@/components/place-search";
import { PublicMap } from "@/components/public-map";
import { signInLink } from "@/lib/after-sign-in";
import { LEVEL_COLOR, LEVEL_LABEL, type Level } from "@/lib/level-style";
import { getPublicPlace, hasDemoData, listMapPlaces } from "@/server/public-places";
import { getT } from "@/server/lang";
import { getCurrentUser } from "@/server/require-role";

// Read the database on every request instead of building the page once at deploy time.
export const dynamic = "force-dynamic";

export default async function Home({ searchParams }: { searchParams: Promise<{ place?: string }> }) {
  const t = await getT();
  const { place: placeId } = await searchParams;
  const [places, place, user, demo] = await Promise.all([
    listMapPlaces(),
    placeId ? getPublicPlace(placeId) : null,
    getCurrentUser(),
    hasDemoData(),
  ]);

  return (
    <div className="flex h-dvh flex-col font-sans">
      <header className="z-10 flex items-center gap-3 border-b bg-white px-4 py-2">
        <h1 className="text-lg font-semibold tracking-tight">Harta Accesibilității</h1>
        <LangToggle className="ml-auto flex gap-1" />
        {/* Visitor: sign in. Signed in: my account (and the dashboard for staff). */}
        <nav className="flex items-center gap-3 text-sm">
          {/* Wider screens: the button lives in the header. Phones: at the bottom of the map (below). */}
          <Link
            href="/assess"
            className="hidden h-8 items-center rounded-lg bg-zinc-900 px-3 font-medium text-white hover:bg-zinc-700 md:inline-flex"
          >
            {t("+ Assess a place")}
          </Link>
          {user && user.role !== "user" && (
            <Link href="/dashboard" className="text-zinc-600 underline">
              {t("Staff dashboard")}
            </Link>
          )}
          {user ? (
            <Link href="/account" className="font-medium underline">
              {t("My account")}
            </Link>
          ) : (
            <Link href={signInLink(placeId ? `/?place=${placeId}` : "/")} className="font-medium underline">
              {t("Sign in")}
            </Link>
          )}
        </nav>
      </header>
      {demo && (
        <p role="note" className="z-10 border-b border-amber-200 bg-amber-50 px-4 py-1.5 text-center text-sm text-amber-900">
          {t("Demo data: the ratings on this map are made up, for demonstration only. MOTIVAȚIE's real data will replace them.")}
        </p>
      )}

      <main className="relative flex-1">
        <PublicMap places={places} selected={place ? { id: place.id, lat: place.lat, lng: place.lng } : null} />

        {/* Search on top, the legend under it (full width on phones). */}
        <div className="pointer-events-none absolute top-3 right-3 left-3 z-20 flex flex-col items-start gap-2 md:right-auto md:w-96">
          <div className="pointer-events-auto w-full">
            <PlaceSearch />
          </div>
          <Legend t={t} />
        </div>

        {/* Phones: a big button within thumb reach (hidden while a place's panel covers the bottom). */}
        {!place && (
          <Link
            href="/assess"
            className="absolute bottom-6 left-1/2 z-20 inline-flex h-12 -translate-x-1/2 items-center whitespace-nowrap rounded-full bg-zinc-900 px-6 text-base font-medium text-white shadow-lg hover:bg-zinc-700 md:hidden"
          >
            {t("+ Assess a place")}
          </Link>
        )}

        {place && (
          // Phone: a sheet over the bottom of the map. Wider screens: a panel on the right.
          <aside
            aria-label={place.name}
            className="absolute inset-x-0 bottom-0 z-10 max-h-[60%] overflow-y-auto rounded-t-2xl bg-white p-4 shadow-2xl md:inset-y-3 md:right-3 md:left-auto md:max-h-none md:w-96 md:rounded-2xl"
          >
            <Link href="/" scroll={false} aria-label={t("Close")} className="float-right -mt-1 rounded-full px-2 text-2xl leading-none text-zinc-500 hover:bg-zinc-100">
              ×
            </Link>
            <PlaceDetails place={place} t={t} />
            <p className="mt-4 text-xs">
              <Link href={`/places/${place.id}`} className="text-zinc-600 underline">
                {t("Link to this place")}
              </Link>
            </p>
          </aside>
        )}
      </main>
    </div>
  );
}

function Legend({ t }: { t: Awaited<ReturnType<typeof getT>> }) {
  return (
    <ul className="pointer-events-auto space-y-1 rounded-lg bg-white/95 px-3 py-2 text-xs shadow" aria-label={t("Legend")}>
      {(Object.keys(LEVEL_LABEL) as Level[]).map((level) => (
        <li key={level} className="flex items-center gap-2">
          <span aria-hidden className="inline-block size-3 rounded-full ring-2 ring-white" style={{ background: LEVEL_COLOR[level] }} />
          {t(LEVEL_LABEL[level])}
        </li>
      ))}
      <li className="text-zinc-500">{t("Other places: not yet rated")}</li>
    </ul>
  );
}

// What the public sees about one place: in the panel over the map (/?place=…) and on its own
// page (/places/…). Server component: it gets the translations from the page.

import Link from "next/link";
import { formatDate } from "@/lib/format";
import type { T } from "@/lib/i18n";
import { LEVEL_BADGE, LEVEL_LABEL } from "@/lib/level-style";
import { PhotoThumbs } from "./photo-thumbs";
import type { PublicCriterion, PublicPlace } from "@/server/public-places";

const CRITERION_MARK: Record<PublicCriterion["level"], { mark: string; label: string; className: string }> = {
  accessible: { mark: "✓", label: "OK", className: "text-green-700" },
  partial: { mark: "~", label: "Partly", className: "text-amber-700" },
  inaccessible: { mark: "✗", label: "Barrier", className: "text-red-700" },
  not_applicable: { mark: "–", label: "Not applicable", className: "text-zinc-500" },
};

export function PlaceDetails({ place, t }: { place: PublicPlace; t: T }) {
  // Opens the phone's maps app (or Google Maps in a browser) with directions to the place.
  const directions = `https://www.google.com/maps/dir/?api=1&destination=${place.lat},${place.lng}`;

  return (
    <article className="space-y-4">
      <header className="space-y-1">
        <h2 className="text-xl font-semibold leading-tight">{place.name}</h2>
        <p className="text-sm text-zinc-600">
          {t.pick(place.category)}
          {place.address ? ` · ${place.address}` : ""}
        </p>
      </header>

      {place.level ? (
        <span className={`inline-block rounded-full px-3 py-1 text-sm font-medium ring-1 ring-inset ${LEVEL_BADGE[place.level]}`}>
          {t(LEVEL_LABEL[place.level])}
        </span>
      ) : (
        <div className="rounded-lg border border-dashed border-zinc-300 p-3 text-sm">
          <p className="font-medium">{t("Not yet rated")}</p>
          <p className="text-zinc-600">{t("Nobody has assessed this place yet. Been there? You can be the first.")}</p>
        </div>
      )}

      {place.criteria.length > 0 && (
        <ul className="space-y-2 text-sm">
          {place.criteria.map((c) => {
            const mark = CRITERION_MARK[c.level];
            return (
              <li key={c.name.en} className="flex gap-2">
                <span aria-hidden className={`w-4 shrink-0 font-bold ${mark.className}`}>
                  {mark.mark}
                </span>
                <div className="min-w-0">
                  <span className="font-medium">{t.pick(c.name)}:</span> {c.answer ? t.pick(c.answer) : t(mark.label)}
                  <span className="sr-only"> ({t(mark.label)})</span>
                  {c.details.length > 0 && <span className="text-zinc-600"> — {c.details.map((d) => t.pick(d)).join(", ")}</span>}
                  {c.notes && <span className="block italic text-zinc-500">“{c.notes}”</span>}
                  {c.photoIds.length > 0 && (
                    <div className="mt-1">
                      <PhotoThumbs ids={c.photoIds} size="sm" alt={(n) => t("Photo {n} for {name}", { n, name: t.pick(c.name) })} />
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {(place.hasDesignatedParking === false || place.lastVerifiedAt) && (
        <p className="text-xs text-zinc-500">
          {place.hasDesignatedParking === false && `${t("No designated parking")} · `}
          {place.lastVerifiedAt && t("Last verified {date}", { date: formatDate(place.lastVerifiedAt, t.lang) })}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        {/* Signed-out people are sent to sign in first and come back to the form. */}
        <Link
          href={`/places/${place.id}/assess`}
          className="inline-flex h-9 items-center rounded-lg bg-zinc-900 px-4 text-sm font-medium text-white hover:bg-zinc-700"
        >
          {t("Assess this place")}
        </Link>
      <a
        href={directions}
        target="_blank"
        rel="noreferrer"
        className="inline-flex h-9 items-center rounded-lg border border-zinc-300 bg-white px-4 text-sm font-medium hover:bg-zinc-100"
      >
        {t("Directions")}
      </a>
      </div>
    </article>
  );
}

import Link from "next/link";
import { notFound } from "next/navigation";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/format";
import { whyNotDeletable } from "@/lib/place-input";
import { LEVEL_LABELS } from "@/lib/scoring";
import { getT } from "@/server/lang";
import { getPlaceDetails } from "@/server/places-admin";
import { requireRole } from "@/server/require-role";
import { hasRole } from "@/server/roles";
import { changePlaceStatus } from "../actions";
import { DeletePlaceForm } from "./delete-form";

// Keys into the translation dictionary (src/lib/i18n.ts).
const STATUS_LABEL = { active: "Shown in the app", hidden: "Hidden", gone_from_osm: "Gone from OpenStreetMap" };
const RESULT_LABEL = { ...LEVEL_LABELS, not_applicable: "Not applicable" };
const SUBMISSION_STATUS = { pending: "Waiting for review", approved: "Approved", rejected: "Rejected" };
const SAVED_MESSAGE: Record<string, string> = {
  "1": "Saved.",
  hidden: "Hidden. The place no longer appears in the app; everything about it is kept.",
  active: "The place appears in the app again.",
  assessment: "Saved. The new assessment is published on the map.",
  "assessment-unpublished":
    "Saved. The answers are kept, but the level isn't shown on the map until the publishing rule is met (see Edit accessibility).",
};

// One place: its details, what's published, and every submission about it.
// Reviewers can look; only admins see the buttons (and the actions check again).
export default async function PlacePage({ params, searchParams }: PageProps<"/dashboard/places/[id]">) {
  const user = await requireRole("reviewer");
  const t = await getT();
  const { id } = await params;
  const { saved, error } = await searchParams;
  const details = await getPlaceDetails(id);
  if (!details) notFound();

  const { place, category, results } = details;
  const isAdmin = hasRole(user.role, "admin");
  const cantDelete = whyNotDeletable(place.source, details.assessmentCount);

  return (
    <div className="space-y-6">
      <nav aria-label="Breadcrumb" className="text-sm">
        <Link href="/dashboard/places" className="underline">
          {t("Places")}
        </Link>
      </nav>

      {typeof saved === "string" && SAVED_MESSAGE[saved] && (
        <Alert role="status">
          <AlertDescription>{t(SAVED_MESSAGE[saved])}</AlertDescription>
        </Alert>
      )}
      {error === "changed" && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{t("Someone changed this place at the same time. Check it and try again.")}</AlertDescription>
        </Alert>
      )}

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold">{place.name}</h1>
          <p className="text-muted-foreground">
            {t.pick(category)}
            {place.address ? ` · ${place.address}` : ""}
          </p>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <Badge variant={place.status === "active" ? "outline" : "destructive"}>{t(STATUS_LABEL[place.status])}</Badge>
            <span>{t("On the map: {level}", { level: place.publishedLevel ? t(LEVEL_LABELS[place.publishedLevel]) : t("Not yet rated") })}</span>
          </div>
        </div>
        {isAdmin && (
          <div className="flex flex-wrap gap-2">
            <Button nativeButton={false} render={<Link href={`/dashboard/places/${place.id}/edit`} />}>
              {t("Edit details")}
            </Button>
            <Button nativeButton={false} variant="outline" render={<Link href={`/dashboard/places/${place.id}/assessment`} />}>
              {t("Edit accessibility")}
            </Button>
            <form action={changePlaceStatus}>
              <input type="hidden" name="placeId" value={place.id} />
              <input type="hidden" name="status" value={place.status === "hidden" ? "active" : "hidden"} />
              <Button type="submit" variant="outline">
                {place.status === "hidden" ? t("Show in the app again") : t("Hide from the app")}
              </Button>
            </form>
          </div>
        )}
      </div>

      <section aria-labelledby="details-heading" className="space-y-2">
        <h2 id="details-heading" className="text-lg font-semibold">
          {t("Details")}
        </h2>
        <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[max-content_1fr]">
          <dt className="text-muted-foreground">{t("Other names")}</dt>
          <dd>{place.otherNames?.length ? place.otherNames.join(", ") : "—"}</dd>
          <dt className="text-muted-foreground">{t("Location")}</dt>
          <dd>
            <a
              href={`https://www.openstreetmap.org/?mlat=${place.lat}&mlon=${place.lng}#map=19/${place.lat}/${place.lng}`}
              target="_blank"
              rel="noreferrer"
              className="underline"
            >
              {place.lat}, {place.lng}
            </a>
          </dd>
          <dt className="text-muted-foreground">{t("Source")}</dt>
          <dd>
            {/* Sample data uses negative OpenStreetMap IDs, which have no page to link to. */}
            {place.source === "osm" && place.osmId! > 0 ? (
              <a
                href={`https://www.openstreetmap.org/${place.osmType}/${place.osmId}`}
                target="_blank"
                rel="noreferrer"
                className="underline"
              >
                OpenStreetMap ({place.osmTag})
              </a>
            ) : place.source === "osm" ? (
              `OpenStreetMap (${place.osmTag})`
            ) : (
              t("Added by an admin")
            )}
          </dd>
          <dt className="text-muted-foreground">{t("Last verified")}</dt>
          <dd>{formatDate(place.lastVerifiedAt, t.lang)}</dd>
        </dl>
        {isAdmin && (
          <Link href={`/dashboard/history?place=${place.id}`} className="text-sm underline">
            {t("Change history for this place")}
          </Link>
        )}
      </section>

      <section aria-labelledby="published-heading" className="space-y-2">
        <h2 id="published-heading" className="text-lg font-semibold">
          {t("Published assessment")}
        </h2>
        {results.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("No approved assessment yet.")}</p>
        ) : (
          <>
            <p className="text-sm text-muted-foreground">
              {t("Verified {date}. Levels change by approving a submission{edit}.", {
                date: formatDate(results[0].verifiedAt, t.lang),
                edit: isAdmin ? t(", or with Edit accessibility") : "",
              })}
            </p>
            <ul className="divide-y rounded-lg border text-sm">
              {results.map((r) => (
                <li key={r.criterion.en} className="flex justify-between gap-4 px-4 py-2">
                  <span>{t.pick(r.criterion)}</span>
                  <span className="text-muted-foreground">{t(RESULT_LABEL[r.level])}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <section aria-labelledby="submissions-heading" className="space-y-2">
        <h2 id="submissions-heading" className="text-lg font-semibold">
          {t("Submissions")}
        </h2>
        {details.submissions.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("Nobody has submitted an assessment of this place yet.")}</p>
        ) : (
          <ul className="divide-y rounded-lg border text-sm">
            {details.submissions.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center gap-2 px-4 py-2">
                <Link href={`/dashboard/review/${s.id}`} prefetch={false} className="font-medium underline-offset-4 hover:underline">
                  {s.kind === "update" ? t("Update") : t("First assessment")}
                </Link>
                <Badge variant={s.status === "rejected" ? "destructive" : s.status === "pending" ? "default" : "outline"}>
                  {t(SUBMISSION_STATUS[s.status])}
                </Badge>
                <span className="text-muted-foreground">
                  {t("by {name} on {date}", { name: s.submittedBy ?? "", date: formatDate(s.submittedAt, t.lang) })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {isAdmin && (
        <section aria-labelledby="delete-heading" className="space-y-2 border-t pt-6">
          <h2 id="delete-heading" className="text-lg font-semibold">
            {t("Delete")}
          </h2>
          {cantDelete ? (
            <p className="text-sm text-muted-foreground">{t(cantDelete)}</p>
          ) : (
            <DeletePlaceForm placeId={place.id} placeName={place.name} />
          )}
        </section>
      )}
    </div>
  );
}

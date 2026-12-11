// "My assessments" on the account page: everything this person sent, newest first, with its status.
// Opening one shows their own answers and photos. Server component (no JavaScript needed).

import Link from "next/link";
import { PhotoThumbs } from "@/components/photo-thumbs";
import { formatDate } from "@/lib/format";
import type { T } from "@/lib/i18n";
import type { MySubmission } from "@/server/submissions";

// Keys into the translation dictionary (src/lib/i18n.ts).
const STATUS = {
  pending: { label: "Waiting for review", className: "bg-amber-50 text-amber-800 ring-amber-600/30" },
  approved: { label: "Approved", className: "bg-green-50 text-green-800 ring-green-600/30" },
  rejected: { label: "Rejected", className: "bg-red-50 text-red-800 ring-red-600/30" },
} as const;

export function MyAssessments({ list, t }: { list: MySubmission[]; t: T }) {
  if (list.length === 0) {
    return (
      <div className="space-y-3 text-sm text-muted-foreground">
        <p>{t("You haven't assessed any place yet.")}</p>
        <Link href="/assess" className="inline-flex h-9 items-center rounded-lg bg-zinc-900 px-4 font-medium text-white hover:bg-zinc-700">
          {t("+ Assess a place")}
        </Link>
      </div>
    );
  }

  return (
    <ul className="divide-y">
      {list.map((s) => {
        const status = STATUS[s.status];
        const photos = s.criteria.reduce((n, c) => n + c.photoIds.length, 0);
        return (
          <li key={s.id} className="py-3">
            <details className="group">
              <summary className="flex cursor-pointer list-none items-start gap-3 [&::-webkit-details-marker]:hidden">
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{s.place.name}</span>
                  <span className="block text-sm text-muted-foreground">
                    {formatDate(s.submittedAt, t.lang)} · {t.n(s.criteria.length, "criterion")}
                    {photos > 0 ? ` · ${t.n(photos, "photo")}` : ""}
                  </span>
                </span>
                <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${status.className}`}>
                  {t(status.label)}
                </span>
                <span aria-hidden className="text-muted-foreground transition-transform group-open:rotate-90">
                  ›
                </span>
              </summary>

              <div className="mt-3 space-y-3 text-sm">
                {s.status === "rejected" && s.rejectionReason && (
                  <p className="rounded-lg bg-red-50 p-3 text-red-900">
                    <span className="font-medium">{t("Reason:")}</span> {s.rejectionReason}
                  </p>
                )}
                {s.status === "pending" && <p className="text-muted-foreground">{t("A MOTIVAȚIE reviewer will check it soon.")}</p>}
                {s.status === "approved" && s.reviewedAt && (
                  <p className="text-muted-foreground">{t("Approved on {date}. Thank you!", { date: formatDate(s.reviewedAt, t.lang) })}</p>
                )}
                <ul className="space-y-2">
                  {s.criteria.map((c, i) => (
                    <li key={i}>
                      <span className="font-medium">{t.pick(c.name)}:</span> {c.answer ? t.pick(c.answer) : "—"}
                      {c.details.length > 0 && <span className="text-muted-foreground"> — {c.details.map((d) => t.pick(d)).join(", ")}</span>}
                      {c.notes && <span className="block italic text-muted-foreground">“{c.notes}”</span>}
                      {c.photoIds.length > 0 && (
                        <div className="mt-1">
                          <PhotoThumbs ids={c.photoIds} size="sm" alt={(n) => t("Photo {n} for {name}", { n, name: t.pick(c.name) })} />
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
                {s.place.onMap && (
                  <Link href={`/?place=${s.place.id}`} className="inline-block underline">
                    {t("See the place on the map")}
                  </Link>
                )}
              </div>
            </details>
          </li>
        );
      })}
    </ul>
  );
}

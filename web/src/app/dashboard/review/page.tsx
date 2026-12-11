import Link from "next/link";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate } from "@/lib/format";
import { LEVEL_LABELS } from "@/lib/scoring";
import { listRecentDecisions, listReviewQueue } from "@/server/dashboard";
import { getT } from "@/server/lang";
import { requireRole } from "@/server/require-role";

// Keys into the translation dictionary (src/lib/i18n.ts).
const DONE_MESSAGE: Record<string, string> = {
  published: "Approved and published on the map.",
  approved: "Approved. The place stays “Not yet rated” until the publishing rule is met.",
  rejected: "Rejected. Nothing was published.",
};

export default async function ReviewQueuePage({ searchParams }: PageProps<"/dashboard/review">) {
  await requireRole("reviewer");
  const t = await getT();
  const { done } = await searchParams;
  const [queue, recent] = await Promise.all([listReviewQueue(), listRecentDecisions()]);

  return (
    <div className="space-y-6">
      {typeof done === "string" && DONE_MESSAGE[done] && (
        <Alert role="status">
          <AlertDescription>
            {t(DONE_MESSAGE[done])} {t("The queue is empty now.")}
          </AlertDescription>
        </Alert>
      )}

      <div>
        <h1 className="text-2xl font-semibold">{t("Review queue")}</h1>
        <p className="text-muted-foreground">
          {t("{submissions} waiting, oldest first.", { submissions: t.n(queue.length, "submission") })}
        </p>
      </div>
      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("Place")}</TableHead>
              <TableHead>{t("Type")}</TableHead>
              <TableHead>{t("Suggested level")}</TableHead>
              <TableHead>{t("Submitted by")}</TableHead>
              <TableHead>{t("Submitted")}</TableHead>
              <TableHead>{t("Opened by")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {queue.map((s) => (
              <TableRow key={s.id}>
                <TableCell className="font-medium">
                  {/* prefetch off: opening the page marks it "opened by you" for other reviewers */}
                  <Link href={`/dashboard/review/${s.id}`} prefetch={false} className="underline underline-offset-4">
                    {s.placeName}
                  </Link>
                </TableCell>
                <TableCell>
                  <Badge variant={s.kind === "update" ? "secondary" : "default"}>
                    {s.kind === "update" ? t("Update") : t("First assessment")}
                  </Badge>
                  {Number(s.photoCount) === 0 && (
                    <Badge variant="outline" className="ml-1">
                      {t("No photos")}
                    </Badge>
                  )}
                </TableCell>
                <TableCell>{s.suggestedLevel ? t(LEVEL_LABELS[s.suggestedLevel]) : "—"}</TableCell>
                <TableCell>{s.submittedBy}</TableCell>
                <TableCell>{formatDate(s.submittedAt, t.lang)}</TableCell>
                <TableCell>{s.openedBy ? `${s.openedBy}, ${formatDate(s.openedSince, t.lang)}` : "—"}</TableCell>
              </TableRow>
            ))}
            {queue.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="text-center text-muted-foreground">
                  {t("Nothing to review.")}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {recent.length > 0 && (
        <section aria-labelledby="recent-heading" className="space-y-2">
          <h2 id="recent-heading" className="text-lg font-semibold">
            {t("Recently decided")}
          </h2>
          <ul className="divide-y rounded-lg border text-sm">
            {recent.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center gap-2 px-4 py-2">
                <Link href={`/dashboard/review/${s.id}`} prefetch={false} className="font-medium underline-offset-4 hover:underline">
                  {s.placeName}
                </Link>
                <Badge variant={s.status === "rejected" ? "destructive" : "outline"}>
                  {s.status === "approved" ? t("Approved") : t("Rejected")}
                </Badge>
                <span className="text-muted-foreground">
                  {t("by {name} on {date}", { name: s.decidedBy ?? "", date: formatDate(s.reviewedAt, t.lang) })}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

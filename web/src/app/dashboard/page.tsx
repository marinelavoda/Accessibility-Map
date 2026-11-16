import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/format";
import { STALE_AFTER_MONTHS, URGENT_AFTER_DAYS, WEEK_DAYS, daysSince, isUrgent, percent } from "@/lib/overview";
import { cn } from "@/lib/utils";
import { getOverview } from "@/server/dashboard";
import { getT } from "@/server/lang";
import { requireRole } from "@/server/require-role";

const linkClass = "underline underline-offset-4";

// The first page staff see: what needs doing (top), then how far the map has got.
// Every number links to the list it counts. The limits (14 days, 24 months) are in src/lib/overview.ts.
export default async function OverviewPage() {
  const user = await requireRole("reviewer");
  const t = await getT();
  const { waiting, coverage, week } = await getOverview(user.id);
  const urgent = isUrgent(waiting.oldest);
  const waitedDays = waiting.oldest ? daysSince(waiting.oldest) : 0;

  const levels = [
    { key: "accessible", symbol: "✓", label: t("Accessible") },
    { key: "partial", symbol: "◐", label: t("Partially accessible") },
    { key: "inaccessible", symbol: "✗", label: t("Inaccessible") },
    { key: "unrated", symbol: "–", label: t("Not yet rated") },
  ] as const;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold">{t("Overview")}</h1>
        <p className="text-muted-foreground">{t("Welcome, {name}.", { name: user.name })}</p>
      </div>

      <section aria-labelledby="attention-heading">
        <Card className={cn(urgent && "ring-2 ring-destructive")}>
          <CardHeader>
            <CardTitle id="attention-heading" className="text-lg">
              {t("Needs attention")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {waiting.count === 0 ? (
              <p>{t("Nothing waiting for review: all caught up ✓")}</p>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-lg font-medium">
                    {t("{submissions} waiting for review", { submissions: t.n(waiting.count, "submission") })}
                  </p>
                  <p className={cn("text-sm", urgent ? "font-medium text-destructive" : "text-muted-foreground")}>
                    {urgent && `${t("Waiting over {days} days.", { days: URGENT_AFTER_DAYS })} `}
                    {waitedDays === 0
                      ? `${t("Oldest waiting since today")}.`
                      : `${t("Oldest waiting {days}", { days: t.n(waitedDays, "day") })} ${t("(since {date})", { date: formatDate(waiting.oldest, t.lang) })}`}
                    .
                  </p>
                </div>
                <Button nativeButton={false} variant={urgent ? "destructive" : "default"} render={<Link href="/dashboard/review" />}>
                  {t("Review now")}
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </section>

      <section aria-labelledby="coverage-heading" className="space-y-3">
        <div>
          <h2 id="coverage-heading" className="text-lg font-semibold">
            {t("Coverage")}
          </h2>
          <p className="text-sm text-muted-foreground">{t("Places shown in the app.")}</p>
        </div>
        <p className="text-xl">
          <span className="font-semibold tabular-nums">{coverage.rated}</span> {t("of")}{" "}
          <Link href="/dashboard/places?status=active" className={linkClass}>
            {t.n(coverage.active, "place")}
          </Link>{" "}
          {t("rated ({percent}%)", { percent: percent(coverage.rated, coverage.active) })}
        </p>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {levels.map((level) => (
            <li key={level.key}>
              <Card size="sm">
                <CardHeader>
                  <CardDescription>
                    <Link href={`/dashboard/places?level=${level.key}&status=active`} className={linkClass}>
                      <span aria-hidden="true">{level.symbol} </span>
                      {level.label}
                    </Link>
                  </CardDescription>
                  <CardTitle className="text-2xl tabular-nums">{coverage.byLevel[level.key]}</CardTitle>
                </CardHeader>
              </Card>
            </li>
          ))}
        </ul>
        <ul className="space-y-1 text-sm">
          <li>
            <Link href="/dashboard/places?status=active&verified=old" className={linkClass}>
              {t.n(coverage.stale, "place")}
            </Link>{" "}
            {t("last verified over {months} months ago", { months: STALE_AFTER_MONTHS })}
          </li>
          <li className="text-muted-foreground">
            {t("Also")}{" "}
            <Link href="/dashboard/places?status=hidden" className={linkClass}>
              {t.n(coverage.hidden, "hidden place")}
            </Link>
            {t(", not counted above.")}
          </li>
        </ul>
      </section>

      <section aria-labelledby="week-heading" className="space-y-3">
        <div>
          <h2 id="week-heading" className="text-lg font-semibold">
            {t("This week")}
          </h2>
          <p className="text-sm text-muted-foreground">{t("The last {days} days.", { days: WEEK_DAYS })}</p>
        </div>
        <dl className="grid gap-3 sm:grid-cols-3">
          {[
            { label: t("Submissions received"), value: week.received },
            { label: t("Submissions decided"), value: week.decided },
            { label: t("Decided by you"), value: week.decidedByYou },
          ].map((item) => (
            <Card key={item.label} size="sm">
              <CardHeader>
                <dt className="text-sm text-muted-foreground">{item.label}</dt>
                <dd className="text-2xl font-semibold tabular-nums">{item.value}</dd>
              </CardHeader>
            </Card>
          ))}
        </dl>
      </section>
    </div>
  );
}

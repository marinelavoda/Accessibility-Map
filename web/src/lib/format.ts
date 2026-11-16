import { countNoun, makeT, type Lang } from "./i18n";

/** "30 Oct 2026" / "30 oct. 2026", or "—" when there is no date. */
export function formatDate(date: Date | null, lang: Lang = "en"): string {
  return date ? date.toLocaleDateString(lang === "ro" ? "ro-RO" : "en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—";
}

/** True if `date` is less than `minutes` ago. */
export function isWithinMinutes(date: Date, minutes: number, now = new Date()): boolean {
  return now.getTime() - date.getTime() < minutes * 60_000;
}

/** "just now", "5 minutes ago", "3 hours ago", or the date for anything older than a day. */
export function formatTimeAgo(date: Date, lang: Lang = "en", now = new Date()): string {
  const t = makeT(lang);
  const minutes = Math.round((now.getTime() - date.getTime()) / 60_000);
  if (minutes < 1) return t("just now");
  if (minutes < 60) return t("{time} ago", { time: countNoun(lang, minutes, "minute") });
  const hours = Math.round(minutes / 60);
  if (hours < 24) return t("{time} ago", { time: countNoun(lang, hours, "hour") });
  return t("on {date}", { date: formatDate(date, lang) });
}

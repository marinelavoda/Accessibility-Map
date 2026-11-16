import Link from "next/link";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate } from "@/lib/format";
import {
  LEVEL_FILTERS,
  PAGE_SIZE,
  SORTS,
  STATUS_FILTERS,
  VERIFIED_FILTERS,
  parsePlaceFilters,
  placeListHref,
} from "@/lib/place-filters";
import { LEVEL_LABELS } from "@/lib/scoring";
import { listPlaces } from "@/server/dashboard";
import { getT } from "@/server/lang";
import { listCategories } from "@/server/places-admin";
import { requireRole } from "@/server/require-role";
import { hasRole } from "@/server/roles";

const STATUS_LABEL = { active: "Active", hidden: "Hidden", gone_from_osm: "Gone from OSM" };
const selectClass = "h-8 w-full rounded-lg border border-input bg-transparent px-2 text-sm";

// Every place, with search, filters and 50 per page. The filters are a plain GET form, so
// they live in the address bar: a filtered list can be bookmarked or sent to a colleague.
// Reviewers can look; admins also get "Add a missing place" and, on each place's page,
// edit / hide / delete.
export default async function PlacesPage({ searchParams }: PageProps<"/dashboard/places">) {
  const user = await requireRole("reviewer");
  const t = await getT();
  const params = await searchParams;
  const filters = parsePlaceFilters(params);
  const [{ rows, total }, categories] = await Promise.all([listPlaces(filters), listCategories()]);

  const first = (filters.page - 1) * PAGE_SIZE + 1;
  const last = first + rows.length - 1;
  const lastPage = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const hasFilters = Boolean(filters.q || filters.category || filters.level || filters.status || filters.verified);

  // The filter labels are English keys (src/lib/place-filters.ts); t() translates them.
  const options = (labels: Record<string, string>) =>
    Object.entries(labels).map(([value, label]) => (
      <option key={value} value={value}>
        {t(label)}
      </option>
    ));

  return (
    <div className="space-y-6">
      {params.deleted === "1" && (
        <Alert role="status">
          <AlertDescription>{t("Place deleted. The change history keeps a record of it.")}</AlertDescription>
        </Alert>
      )}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">{t("Places")}</h1>
          <p className="text-muted-foreground">{t("Every place, including hidden ones.")}</p>
        </div>
        {hasRole(user.role, "admin") && (
          <Button nativeButton={false} render={<Link href="/dashboard/places/new" />}>
            {t("Add a missing place")}
          </Button>
        )}
      </div>

      <form method="get" role="search" aria-label={t("Search and filter places")} className="space-y-3 rounded-lg border p-4">
        <div className="space-y-1">
          <Label htmlFor="q">{t("Search by name or address")}</Label>
          <Input
            id="q"
            name="q"
            type="search"
            defaultValue={filters.q}
            placeholder={t("e.g. farmacia, or stefan cel mare 83 (diacritics optional)")}
          />
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="space-y-1">
            <Label htmlFor="category">{t("Category")}</Label>
            <select id="category" name="category" defaultValue={filters.category ?? ""} className={selectClass}>
              <option value="">{t("All categories")}</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {t.pick(c.name)}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="level">{t("Level on the map")}</Label>
            <select id="level" name="level" defaultValue={filters.level ?? ""} className={selectClass}>
              <option value="">{t("Any level")}</option>
              {options(LEVEL_FILTERS)}
            </select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="status">{t("Status")}</Label>
            <select id="status" name="status" defaultValue={filters.status ?? ""} className={selectClass}>
              <option value="">{t("Any status")}</option>
              {options(STATUS_FILTERS)}
            </select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="verified">{t("Last verified")}</Label>
            <select id="verified" name="verified" defaultValue={filters.verified ?? ""} className={selectClass}>
              <option value="">{t("Any time")}</option>
              {options(VERIFIED_FILTERS)}
            </select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="sort">{t("Sort by")}</Label>
            <select id="sort" name="sort" defaultValue={filters.sort} className={selectClass}>
              {options(SORTS)}
            </select>
          </div>
        </div>
        <div className="flex gap-2">
          <Button type="submit">{t("Search")}</Button>
          {hasFilters && (
            <Button nativeButton={false} variant="outline" render={<Link href={placeListHref({ ...filters, q: "", category: null, level: null, status: null, verified: null, page: 1 })} />}>
              {t("Clear filters")}
            </Button>
          )}
        </div>
      </form>

      <p role="status" className="text-sm text-muted-foreground">
        {total === 0
          ? t("No places match.")
          : rows.length === 0
            ? t("There are only {total} matching places; this page is past the end.", { total })
            : t("Showing {first}–{last} of {places}{match}.", {
                first,
                last,
                places: t.n(total, "place"),
                match: hasFilters ? t(" that match") : "",
              })}
      </p>

      {rows.length > 0 && (
        <div className="overflow-x-auto rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("Name")}</TableHead>
                <TableHead>{t("Category")}</TableHead>
                <TableHead>{t("Level on the map")}</TableHead>
                <TableHead>{t("Last verified")}</TableHead>
                <TableHead>{t("Status")}</TableHead>
                <TableHead>{t("Source")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="font-medium">
                    <Link href={`/dashboard/places/${p.id}`} className="underline underline-offset-4">
                      {p.name}
                    </Link>
                  </TableCell>
                  <TableCell>{t.pick(p.category)}</TableCell>
                  <TableCell>
                    {p.level ? t(LEVEL_LABELS[p.level]) : <span className="text-muted-foreground">{t("Not yet rated")}</span>}
                  </TableCell>
                  <TableCell>{formatDate(p.lastVerifiedAt, t.lang)}</TableCell>
                  <TableCell>
                    <Badge variant={p.status === "active" ? "outline" : "destructive"}>{t(STATUS_LABEL[p.status])}</Badge>
                  </TableCell>
                  <TableCell>{p.source === "osm" ? "OpenStreetMap" : t("Added by admin")}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {(filters.page > 1 || (rows.length > 0 && last < total)) && (
        <nav aria-label={t("Pages")} className="flex items-center gap-2">
          {filters.page > 1 && (
            <Button nativeButton={false} variant="outline" render={<Link href={placeListHref(filters, { page: Math.min(filters.page - 1, lastPage) })} />}>
              {t("Previous page")}
            </Button>
          )}
          <span className="text-sm text-muted-foreground">{t("Page {page} of {last}", { page: filters.page, last: lastPage })}</span>
          {rows.length > 0 && last < total && (
            <Button nativeButton={false} variant="outline" render={<Link href={placeListHref(filters, { page: filters.page + 1 })} />}>
              {t("Next page")}
            </Button>
          )}
        </nav>
      )}
    </div>
  );
}

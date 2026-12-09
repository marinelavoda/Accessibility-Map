// Imports (or refreshes) the places of Chișinău from OpenStreetMap.
//
//   npm run osm:import                         report only, local database
//   npm run osm:import -- --apply              ...and write the changes
//   npm run osm:import -- --remote             report only, LIVE database
//   npm run osm:import -- --remote --apply     ...and write them to the live site
//   add --fresh to download again even if today's download is saved
//
// What it does:
//   1. Reads the categories (and their OpenStreetMap tags) and the places already imported.
//   2. Downloads every named place in the city of Chișinău with one of those tags (Overpass API).
//      The download is saved in web/.osm-cache/ and reused for 24 hours, to go easy on Overpass.
//   3. Compares (src/lib/osm-import.ts) and prints what would change.
//   4. With --apply: writes one SQL file and runs it with wrangler. Every change gets a
//      change_log row with an empty changed_by (= made by the system).
//
// It never touches the published fields (hard rule 3), keeps fields an admin corrected,
// and stops if the download is much smaller than what's in the database.
//
// One thing to know: wrangler runs the SQL file statement by statement, not as one batch
// (a whole city doesn't fit in one D1 batch). If a run stops halfway, run it again: it
// compares with the database afresh and does only what's left.

import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  DETAIL_FIELDS,
  ImportTooSmallError,
  overpassQuery,
  planOsmImport,
  toPlace,
  type CategoryRule,
  type DetailField,
  type ExistingPlace,
  type ImportedPlace,
  type OsmElement,
} from "../src/lib/osm-import.ts";

/** The city of Chișinău (OpenStreetMap relation 1748490); Overpass area IDs add 3600000000. */
const CITY_AREA_ID = 3600000000 + 1748490;
/** The main public Overpass server, then a mirror: the main one is sometimes "at capacity". */
const OVERPASS_URLS = ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter"];
const CACHE_DIR = join(import.meta.dirname, "..", ".osm-cache");
const ONE_DAY = 24 * 60 * 60 * 1000;

const args = process.argv.slice(2);
const remote = args.includes("--remote");
const apply = args.includes("--apply");
const fresh = args.includes("--fresh");
const where = remote ? "the LIVE database" : "the local database";

// ---------------------------------------------------------------------------
// Database (through wrangler)
// ---------------------------------------------------------------------------

function wrangler(extra: string[]) {
  const result = spawnSync("npx", ["wrangler", "d1", "execute", "DB", remote ? "--remote" : "--local", ...extra], {
    encoding: "utf8",
    maxBuffer: 512 * 1024 * 1024,
  });
  if (result.status !== 0) {
    console.error(result.stdout, result.stderr);
    process.exit(result.status ?? 1);
  }
  return result.stdout;
}

function query<T>(sql: string): T[] {
  const output = JSON.parse(wrangler(["--json", "--command", sql]));
  return output[0].results as T[];
}

/** Turns a JS value into a SQL literal. Objects and arrays become JSON text. */
function sqlValue(v: unknown): string {
  if (v === null || v === undefined) return "NULL";
  if (typeof v === "number") return String(v);
  const text = typeof v === "string" ? v : JSON.stringify(v);
  return `'${text.replaceAll("'", "''")}'`;
}

/** Column names in the database: otherNames → other_names. */
const column = (field: string) => field.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
const forLog = (row: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(row).filter(([, v]) => v !== null).map(([k, v]) => [column(k), v]));

// ---------------------------------------------------------------------------
// 1. What's in the database
// ---------------------------------------------------------------------------

console.log(`Reading categories and places from ${where}…`);

const categoryRows = query<{ id: string; name: string; osm_tags: string }>(
  "SELECT id, name, osm_tags FROM categories ORDER BY display_order",
);
const categories: CategoryRule[] = categoryRows.map((c) => ({ id: c.id, osmTags: JSON.parse(c.osm_tags) }));
const categoryName = new Map(categoryRows.map((c) => [c.id, JSON.parse(c.name).ro as string]));
if (categories.length === 0) {
  console.error("There are no categories in the database, so nothing can be imported.");
  process.exit(1);
}

type PlaceRow = {
  id: string; osm_type: ExistingPlace["osmType"]; osm_id: number; osm_tag: string | null; name: string;
  other_names: string | null; category_id: string; lat: number; lng: number; address: string | null;
  status: ExistingPlace["status"]; has_assessments: number;
};
const placeRows = query<PlaceRow>(`
  SELECT p.id, p.osm_type, p.osm_id, p.osm_tag, p.name, p.other_names, p.category_id, p.lat, p.lng,
         p.address, p.status, EXISTS (SELECT 1 FROM assessments a WHERE a.place_id = p.id) AS has_assessments
  FROM places p WHERE p.source = 'osm'`);

// Fields a person changed on the dashboard (change_log rows with a changed_by).
const edits = query<{ record_id: string; new_row: string | null }>(
  "SELECT record_id, new_row FROM change_log WHERE table_name = 'places' AND action = 'update' AND changed_by IS NOT NULL",
);
const editedFields = new Map<string, Set<DetailField>>();
for (const edit of edits) {
  const fields = editedFields.get(edit.record_id) ?? new Set<DetailField>();
  for (const key of Object.keys(JSON.parse(edit.new_row ?? "{}"))) {
    const field = DETAIL_FIELDS.find((f) => column(f) === key);
    if (field) fields.add(field);
  }
  editedFields.set(edit.record_id, fields);
}

const existing: ExistingPlace[] = placeRows.map((p) => ({
  id: p.id,
  osmType: p.osm_type,
  osmId: p.osm_id,
  osmTag: p.osm_tag ?? "",
  name: p.name,
  otherNames: p.other_names ? JSON.parse(p.other_names) : null,
  categoryId: p.category_id,
  lat: p.lat,
  lng: p.lng,
  address: p.address,
  status: p.status,
  hasAssessments: p.has_assessments === 1,
  adminEditedFields: [...(editedFields.get(p.id) ?? [])],
}));

// ---------------------------------------------------------------------------
// 2. Download from OpenStreetMap
// ---------------------------------------------------------------------------

mkdirSync(CACHE_DIR, { recursive: true });
const cacheFile = join(CACHE_DIR, "overpass-chisinau.json");
const query_ = overpassQuery(CITY_AREA_ID, categories);
const queryFile = join(CACHE_DIR, "overpass-query.txt");
const cacheIsUsable =
  !fresh &&
  existsSync(cacheFile) &&
  Date.now() - statSync(cacheFile).mtimeMs < ONE_DAY &&
  existsSync(queryFile) &&
  readFileSync(queryFile, "utf8") === query_; // categories' tags unchanged

let elements: OsmElement[];
if (cacheIsUsable) {
  console.log("Using today's saved OpenStreetMap download (add --fresh to download again).");
  elements = JSON.parse(readFileSync(cacheFile, "utf8")).elements;
} else {
  console.log("Downloading places from OpenStreetMap (Overpass). This can take a minute…");
  const body = await download(query_);
  writeFileSync(cacheFile, body);
  writeFileSync(queryFile, query_);
  elements = JSON.parse(body).elements;
}

/** Tries each server up to 3 times, waiting 30 s, then 60 s, between tries. */
async function download(data: string): Promise<string> {
  let wait = 30;
  for (let attempt = 1; attempt <= 3; attempt++) {
    for (const url of OVERPASS_URLS) {
      try {
        const response = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "accessibility-map-osm-import/1.0" },
          body: new URLSearchParams({ data }),
        });
        const body = await response.text();
        // Overpass reports timeouts and memory limits in "remark", with partial results: don't use them.
        const remark = response.ok ? JSON.parse(body).remark : undefined;
        if (response.ok && !remark) return body;
        console.log(`  ${new URL(url).host}: ${remark ?? `answered ${response.status}`}`);
      } catch (error) {
        console.log(`  ${new URL(url).host}: ${error instanceof Error ? error.message : error}`);
      }
    }
    if (attempt < 3) {
      console.log(`  Busy. Waiting ${wait} s before trying again…`);
      await new Promise((resolve) => setTimeout(resolve, wait * 1000));
      wait *= 2;
    }
  }
  console.error("OpenStreetMap's servers are busy. Nothing was changed: try again in a while.");
  process.exit(1);
}

const fetched: ImportedPlace[] = elements
  .map((e) => toPlace(e, categories))
  .filter((p): p is ImportedPlace => p !== null);
console.log(`OpenStreetMap: ${elements.length} elements, ${fetched.length} places to import.`);

// ---------------------------------------------------------------------------
// 3. Compare and report
// ---------------------------------------------------------------------------

let plan;
try {
  plan = planOsmImport(existing, fetched);
} catch (error) {
  if (error instanceof ImportTooSmallError) {
    console.error(error.message);
    process.exit(1);
  }
  throw error;
}

const examples = (names: string[]) => (names.length ? `  e.g. ${names.slice(0, 5).join("; ")}` : "");
const byCategory = new Map<string, number>();
for (const p of plan.inserts) byCategory.set(p.categoryId, (byCategory.get(p.categoryId) ?? 0) + 1);

console.log(`
Report for ${where}:
  New places:            ${plan.inserts.length}
${[...byCategory].sort((a, b) => b[1] - a[1]).map(([id, n]) => `      ${categoryName.get(id) ?? id}: ${n}`).join("\n")}
  Changed:               ${plan.updates.length}${examples(plan.updates.map((u) => `${u.name} (${Object.keys(u.newValues).join(", ")})`))}
  Unchanged:             ${plan.unchanged.length}
  Gone, kept (assessed): ${plan.markGone.length}${examples(plan.markGone.map((p) => p.name))}
  Gone, deleted:         ${plan.deletes.length}${examples(plan.deletes.map((p) => p.name))}`);
if (plan.keptCorrections.length > 0) {
  console.log(`
OpenStreetMap differs from an admin's correction for ${plan.keptCorrections.length} place(s). The correction was kept;
consider fixing these on openstreetmap.org too:`);
  for (const k of plan.keptCorrections) console.log(`  ${k.name}: ${k.fields.join(", ")}`);
}

if (!apply) {
  console.log(`\nNothing was changed. Run again with --apply to write this to ${where}.`);
  process.exit(0);
}

// ---------------------------------------------------------------------------
// 4. Write
// ---------------------------------------------------------------------------

const now = Date.now();
const sql: string[] = [];
const log = (recordId: string, action: string, oldRow: unknown, newRow: unknown) =>
  `INSERT INTO change_log (table_name, record_id, action, old_row, new_row, changed_by, changed_at) VALUES ('places', ${sqlValue(recordId)}, '${action}', ${sqlValue(oldRow)}, ${sqlValue(newRow)}, NULL, ${now});`;

for (const p of plan.inserts) {
  const id = crypto.randomUUID();
  const row = {
    id, source: "osm", osmType: p.osmType, osmId: p.osmId, osmTag: p.osmTag, osmSyncedAt: now, name: p.name,
    otherNames: p.otherNames, categoryId: p.categoryId, lat: p.lat, lng: p.lng, address: p.address,
    status: "active", createdAt: now, updatedAt: now,
  };
  sql.push(`INSERT INTO places (${Object.keys(row).map(column).join(", ")}) VALUES (${Object.values(row).map(sqlValue).join(", ")});`);
  const logged = {
    source: "osm", osmType: p.osmType, osmId: p.osmId, name: p.name, otherNames: p.otherNames,
    categoryId: p.categoryId, lat: p.lat, lng: p.lng, address: p.address, status: "active",
  };
  sql.push(log(id, "insert", null, forLog(logged)));
}

for (const u of plan.updates) {
  const sets = Object.entries(u.newValues).map(([field, value]) => `${column(field)} = ${sqlValue(value)}`);
  sql.push(`UPDATE places SET ${sets.join(", ")}, osm_synced_at = ${now}, updated_at = ${now} WHERE id = ${sqlValue(u.id)};`);
  sql.push(log(u.id, "update", forLog(u.oldValues), forLog(u.newValues)));
}

// Found again, nothing changed: only remember when we last checked (not logged: no data changed).
for (let i = 0; i < plan.unchanged.length; i += 500) {
  const ids = plan.unchanged.slice(i, i + 500).map(sqlValue).join(", ");
  sql.push(`UPDATE places SET osm_synced_at = ${now} WHERE id IN (${ids});`);
}

for (const p of plan.markGone) {
  sql.push(`UPDATE places SET status = 'gone_from_osm', updated_at = ${now} WHERE id = ${sqlValue(p.id)};`);
  sql.push(log(p.id, "update", { status: p.status }, { status: "gone_from_osm" }));
}

// Deleted only if it still has no assessment when the SQL runs (someone may have submitted one
// since the comparison); the log row checks the same thing, so they always agree.
for (const p of plan.deletes) {
  const stillDeletable = `id = ${sqlValue(p.id)} AND NOT EXISTS (SELECT 1 FROM assessments WHERE place_id = ${sqlValue(p.id)})`;
  const oldRow = forLog({ source: "osm", osmType: p.osmType, osmId: p.osmId, name: p.name, otherNames: p.otherNames, categoryId: p.categoryId, lat: p.lat, lng: p.lng, address: p.address, status: p.status });
  sql.push(
    `INSERT INTO change_log (table_name, record_id, action, old_row, new_row, changed_by, changed_at) SELECT 'places', id, 'delete', ${sqlValue(oldRow)}, NULL, NULL, ${now} FROM places WHERE ${stillDeletable};`,
  );
  sql.push(`DELETE FROM places WHERE ${stillDeletable};`);
}

if (sql.length === 0) {
  console.log("\nNothing to write.");
  process.exit(0);
}

const sqlFile = join(CACHE_DIR, "import.sql");
writeFileSync(sqlFile, sql.join("\n") + "\n");
console.log(`\nWriting ${sql.length} statements to ${where}…`);
wrangler(["--file", sqlFile, ...(remote ? ["--yes"] : [])]);
console.log(`Done. ${plan.inserts.length} added, ${plan.updates.length} changed, ${plan.markGone.length} marked gone, ${plan.deletes.length} deleted.`);

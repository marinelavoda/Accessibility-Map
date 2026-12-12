// DEMO DATA: made-up accessibility ratings for real places, so the map has something to show
// before MOTIVAȚIE's real data is imported. FOR DEMOS ONLY. The ratings are invented.
//
//   npm run demo:data                 add demo ratings to the local database
//   npm run demo:data -- --remove     take them all away again
//   add --remote to do the same on the LIVE database (only with the project owner's OK)
//
// What it writes, for about 150 active OpenStreetMap places that have no rating yet:
//   - an assessment (origin "motivatie_import", current), its criterion results and answers,
//     generated from a few answer profiles and scored with the real rules (src/lib/scoring.ts);
//   - the place's published level, parking and last-verified date (what the map shows);
//   - a change_log row per place (hard rule 5).
// Every row it adds has an id starting with "demo_", which is how --remove finds them, and the map
// shows a "demo data" banner while any demo rating is current (src/server/public-places.ts).
// --remove only clears a place's published fields if its current assessment is a demo one.

import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { isPublishable, levelFromMainAnswer, suggestLevel, type AnswerMap } from "../src/lib/scoring.ts";

const args = process.argv.slice(2);
const remote = args.includes("--remote");
const remove = args.includes("--remove");
const HOW_MANY = 150;
const PER_CATEGORY = 20;

function wrangler(extra: string[]) {
  const result = spawnSync("npx", ["wrangler", "d1", "execute", "DB", remote ? "--remote" : "--local", ...extra], {
    encoding: "utf8",
    maxBuffer: 256 * 1024 * 1024,
  });
  if (result.status !== 0) {
    console.error(result.stdout, result.stderr);
    process.exit(result.status ?? 1);
  }
  return result.stdout;
}
function query<T>(sql: string): T[] {
  return JSON.parse(wrangler(["--json", "--command", sql]))[0].results as T[];
}
function sqlValue(v: unknown): string {
  if (v === null || v === undefined) return "NULL";
  if (typeof v === "boolean") return v ? "1" : "0";
  if (typeof v === "number") return String(v);
  const text = typeof v === "string" ? v : JSON.stringify(v);
  return `'${text.replaceAll("'", "''")}'`;
}
function run(sql: string[]) {
  const dir = join(import.meta.dirname, "..", ".osm-cache");
  mkdirSync(dir, { recursive: true });
  const file = join(dir, "demo-data.sql");
  writeFileSync(file, sql.join("\n") + "\n");
  wrangler(["--file", file, ...(remote ? ["--yes"] : [])]);
}

const where = remote ? "the LIVE database" : "the local database";
const now = Date.now();

// ---------------------------------------------------------------------------
// --remove
// ---------------------------------------------------------------------------
if (remove) {
  const [{ n }] = query<{ n: number }>("SELECT count(*) AS n FROM assessments WHERE id LIKE 'demo\\_%' ESCAPE '\\'");
  console.log(`Removing ${n} demo ratings from ${where}…`);
  run([
    `INSERT INTO change_log (table_name, record_id, action, old_row, new_row, changed_by, changed_at)
       SELECT 'places', place_id, 'update', '{"demo_data":true}', '{"published_level":null,"demo_data":"removed"}', NULL, ${now}
       FROM assessments WHERE id LIKE 'demo\\_%' ESCAPE '\\' AND is_current = 1;`,
    `UPDATE places SET published_level = NULL, has_designated_parking = NULL, last_verified_at = NULL, updated_at = ${now}
       WHERE id IN (SELECT place_id FROM assessments WHERE id LIKE 'demo\\_%' ESCAPE '\\' AND is_current = 1);`,
    `DELETE FROM answers WHERE id LIKE 'demo\\_%' ESCAPE '\\';`,
    `DELETE FROM criterion_results WHERE id LIKE 'demo\\_%' ESCAPE '\\';`,
    `DELETE FROM assessments WHERE id LIKE 'demo\\_%' ESCAPE '\\';`,
  ]);
  console.log("Done. The map is back to real data only.");
  process.exit(0);
}

// ---------------------------------------------------------------------------
// Add
// ---------------------------------------------------------------------------
const [{ n: existing }] = query<{ n: number }>("SELECT count(*) AS n FROM assessments WHERE id LIKE 'demo\\_%' ESCAPE '\\'");
if (existing > 0) {
  console.log(`${where} already has demo data (${existing} ratings). Run with --remove first to start over.`);
  process.exit(0);
}

type Criterion = { id: string; code: string; mandatory: number; questionId: string; detailsId: string | null; detailsCode: string | null };
const criteria = query<Criterion>(`
  SELECT c.id, c.code, c.is_mandatory AS mandatory, qm.id AS questionId, qd.id AS detailsId, qd.code AS detailsCode
  FROM criteria c
  JOIN questions qm ON qm.criterion_id = c.id AND qm.code = 'main'
  LEFT JOIN questions qd ON qd.criterion_id = c.id AND qd.type = 'checkboxes'
  WHERE c.is_active = 1`);
const mandatory = criteria.filter((c) => c.mandatory).map((c) => c.code);

const candidates = query<{ id: string; category: string }>(`
  SELECT id, category_id AS category FROM places
  WHERE status = 'active' AND source = 'osm' AND published_level IS NULL`);

// A small seeded random generator, so the same database gets the same demo data each time.
let seed = 20261212;
const random = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const pick = <T,>(items: T[]) => items[Math.floor(random() * items.length)];

// Spread the places over categories, so every filter shows something.
const byCategory = new Map<string, string[]>();
for (const p of candidates) byCategory.set(p.category, [...(byCategory.get(p.category) ?? []), p.id]);
const chosen: string[] = [];
for (const ids of byCategory.values()) {
  const shuffled = ids.map((id) => [random(), id] as const).sort((a, b) => a[0] - b[0]).map(([, id]) => id);
  chosen.push(...shuffled.slice(0, PER_CATEGORY));
}
const places = chosen.map((id) => [random(), id] as const).sort((a, b) => a[0] - b[0]).slice(0, HOW_MANY).map(([, id]) => id);

/** Main answer + details per criterion, for one of three made-up profiles. */
function makeAnswers(profile: "good" | "mixed" | "bad"): Record<string, { main: string; details?: string[] }> {
  const parking = { main: pick(["yes", "no", "no"]) };
  if (profile === "good") {
    return {
      access_until_entering: { main: "accessible" },
      ramp: { main: "not_needed" },
      entrance_doors: { main: "wide" },
      interior_space: { main: "accessible" },
      adapted_toilet: { main: pick(["yes", "yes", "no_public_toilet"]) },
      designated_parking: parking,
      elevator: { main: pick(["yes", "not_needed"]) },
      interior_doors: { main: "wide" },
      checkout_counter: { main: pick(["yes", "not_applicable"]) },
    };
  }
  if (profile === "mixed") {
    return {
      access_until_entering: { main: "inaccessible", details: ["curb"] },
      ramp: { main: "yes", details: [pick(["concrete", "metal", "pavement"]), "handrail"] },
      entrance_doors: { main: "wide" },
      interior_space: { main: pick(["accessible", "inaccessible"]) },
      adapted_toilet: { main: pick(["no", "no", "yes"]) },
      designated_parking: parking,
      interior_doors: { main: pick(["wide", "narrow"]) },
    };
  }
  return {
    access_until_entering: { main: "inaccessible", details: ["stairs"] },
    ramp: { main: "no" },
    entrance_doors: { main: pick(["narrow", "wide"]) },
    ...(random() < 0.5 ? { interior_space: { main: "inaccessible" } } : {}),
  };
}

const sql: string[] = [];
const counts = { accessible: 0, partial: 0, inaccessible: 0, skipped: 0 };
const insert = (table: string, row: Record<string, unknown>) =>
  sql.push(`INSERT INTO ${table} (${Object.keys(row).map((c) => `"${c}"`).join(", ")}) VALUES (${Object.values(row).map(sqlValue).join(", ")});`);

for (const placeId of places) {
  const raw = makeAnswers(pick(["good", "good", "mixed", "mixed", "mixed", "bad", "bad"] as const));
  const answers: AnswerMap = {};
  for (const [code, a] of Object.entries(raw)) answers[code] = { level: levelFromMainAnswer(a.main), main: a.main, details: a.details };
  const level = suggestLevel(answers, mandatory).level;
  if (!isPublishable(answers, level, mandatory)) {
    counts.skipped++;
    continue;
  }
  counts[level]++;

  // Verified some time in the last 18 months.
  const verifiedAt = now - Math.floor(random() * 540) * 86_400_000;
  const assessmentId = `demo_a_${placeId}`;
  insert("assessments", { id: assessmentId, place_id: placeId, origin: "motivatie_import", based_on_id: null, overall_level: level, is_current: true, verified_at: verifiedAt, created_at: verifiedAt });
  for (const [code, a] of Object.entries(raw)) {
    const crit = criteria.find((c) => c.code === code);
    if (!crit) continue;
    const resultId = `demo_r_${placeId}_${code}`;
    insert("criterion_results", { id: resultId, assessment_id: assessmentId, criterion_id: crit.id, level: answers[code].level, created_at: verifiedAt });
    insert("answers", { id: `demo_ans_${placeId}_${code}`, criterion_result_id: resultId, question_id: crit.questionId, value: JSON.stringify(a.main) });
    if (a.details && crit.detailsId) {
      insert("answers", { id: `demo_ans_${placeId}_${code}_d`, criterion_result_id: resultId, question_id: crit.detailsId, value: JSON.stringify(a.details) });
    }
  }
  const parking = raw.designated_parking ? raw.designated_parking.main === "yes" : null;
  sql.push(
    `UPDATE places SET published_level = ${sqlValue(level)}, has_designated_parking = ${sqlValue(parking)}, last_verified_at = ${verifiedAt}, updated_at = ${now} WHERE id = ${sqlValue(placeId)} AND published_level IS NULL;`,
  );
  insert("change_log", {
    table_name: "places", record_id: placeId, action: "update", old_row: { published_level: null },
    new_row: { published_level: level, demo_data: true }, changed_by: null, changed_at: now,
  });
}

console.log(`Adding demo ratings to ${where}: ${counts.accessible} accessible, ${counts.partial} partially accessible, ${counts.inaccessible} inaccessible (${counts.skipped} skipped)…`);
run(sql);
console.log("Done. Remove them with: npm run demo:data -- --remove" + (remote ? " --remote" : ""));

import assert from "node:assert/strict";
import { test } from "node:test";
import { countNoun, makeT, pick, toLang } from "../src/lib/i18n.ts";

test("Romanian is the default; only 'en' switches", () => {
  assert.equal(toLang(undefined), "ro");
  assert.equal(toLang("fr"), "ro");
  assert.equal(toLang("en"), "en");
});

test("Romanian counts put 'de' before the noun from 20 up", () => {
  assert.equal(countNoun("ro", 1, "place"), "1 loc");
  assert.equal(countNoun("ro", 3, "place"), "3 locuri");
  assert.equal(countNoun("ro", 19, "place"), "19 locuri");
  assert.equal(countNoun("ro", 20, "place"), "20 de locuri");
  assert.equal(countNoun("ro", 101, "place"), "101 locuri");
  assert.equal(countNoun("ro", 120, "place"), "120 de locuri");
  assert.equal(countNoun("en", 1, "place"), "1 place");
  assert.equal(countNoun("en", 2, "place"), "2 places");
});

test("untranslated text falls back to English; placeholders are filled", () => {
  const ro = makeT("ro");
  assert.equal(ro("Review now"), "Verifică acum");
  assert.equal(ro("Some text nobody translated"), "Some text nobody translated");
  assert.equal(ro("Welcome, {name}.", { name: "Ana" }), "Bun venit, Ana.");
  assert.equal(makeT("en")("Review now"), "Review now");
});

test("database labels: Romanian when present, else English", () => {
  assert.equal(pick("ro", { ro: "Sănătate", en: "Health" }), "Sănătate");
  assert.equal(pick("ro", { en: "Health" }), "Health");
  assert.equal(pick("en", { ro: "Sănătate", en: "Health" }), "Health");
});

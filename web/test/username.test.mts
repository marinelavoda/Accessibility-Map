// Run with `npm test`. Username and name rules (src/lib/username.ts).

import assert from "node:assert/strict";
import { test } from "node:test";
import { fullName, nameProblem, normalizeUsername, usernameProblem } from "../src/lib/username.ts";

test("usernames: 3–20 characters, letters, digits, '.' and '_'", () => {
  assert.equal(usernameProblem("ana"), null);
  assert.equal(usernameProblem("ana.popescu_92"), null);
  assert.equal(usernameProblem("  Ana  "), null); // spaces around are trimmed, capitals allowed
  assert.match(usernameProblem("an")!, /3 to 20/);
  assert.match(usernameProblem("a".repeat(21))!, /3 to 20/);
  assert.match(usernameProblem("ana popescu")!, /only contain/);
  assert.match(usernameProblem("ană")!, /only contain/); // no diacritics
  assert.match(usernameProblem("_ana")!, /start with/);
  assert.match(usernameProblem("ana@x")!, /only contain/);
});

test("usernames: reserved names are refused, also with dots or capitals", () => {
  for (const u of ["admin", "Admin", "motivatie", "MOTIVATIE", "moti.vatie", "Harta", "ad_min"]) {
    assert.match(usernameProblem(u)!, /isn't available/, u);
  }
});

test("usernames are compared without capitals", () => {
  assert.equal(normalizeUsername("  AnaP "), "anap");
});

test("first and last names", () => {
  assert.equal(nameProblem("Ana"), null);
  assert.equal(nameProblem("Ana-Maria"), null);
  assert.match(nameProblem("  ")!, /first and last name/);
  assert.match(nameProblem("x".repeat(51))!, /at most 50/);
  assert.equal(fullName(" Ana ", " Popescu "), "Ana Popescu");
});

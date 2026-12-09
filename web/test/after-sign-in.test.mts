import assert from "node:assert/strict";
import { test } from "node:test";
import { landingPageFor, safeNext, signInLink } from "../src/lib/after-sign-in.ts";

test("after sign-in: staff to the dashboard, users to the map", () => {
  assert.equal(landingPageFor("admin"), "/dashboard");
  assert.equal(landingPageFor("reviewer"), "/dashboard");
  assert.equal(landingPageFor("user"), "/");
});

test("after sign-in: back to the page that asked, if it's on this site", () => {
  assert.equal(landingPageFor("user", "/places/42"), "/places/42");
  assert.equal(landingPageFor("admin", "/?place=abc"), "/?place=abc");
  assert.equal(landingPageFor("user", "/account"), "/account");
});

test("after sign-in: never to another website, never back to sign-in", () => {
  for (const bad of [
    "https://evil.com",
    "http://evil.com/places",
    "//evil.com",
    "/\\evil.com",
    "/places\\..\\x",
    "javascript:alert(1)",
    "evil.com",
    "",
    "/sign-in",
    "/sign-up?next=/",
    "/\u0000x",
    "/" + "a".repeat(600),
    undefined,
    ["/places/1"],
  ]) {
    assert.equal(safeNext(bad), null, JSON.stringify(bad));
    assert.equal(landingPageFor("user", bad), "/", JSON.stringify(bad));
  }
});

test("sign-in links carry the page to come back to", () => {
  assert.equal(signInLink("/places/42"), "/sign-in?next=%2Fplaces%2F42");
  assert.equal(signInLink("/?place=a b"), "/sign-in?next=%2F%3Fplace%3Da%20b");
  assert.equal(signInLink("/"), "/sign-in");
  assert.equal(signInLink("https://evil.com"), "/sign-in");
  assert.equal(signInLink("/account", "sign-up"), "/sign-up?next=%2Faccount");
});

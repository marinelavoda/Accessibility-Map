import assert from "node:assert/strict";
import { test } from "node:test";
import { osmRefFromFeatureId } from "../src/lib/map-feature-id.ts";

test("base-map icon IDs: OpenStreetMap ID plus a type digit (real IDs from Chișinău)", () => {
  // "3D Diagnostic", a point
  assert.deepEqual(osmRefFromFeatureId(37216426541), { osmType: "node", osmId: 3721642654 });
  // "Policlinica Stomatologică Republicană", a relation
  assert.deepEqual(osmRefFromFeatureId(134090003), { osmType: "relation", osmId: 13409000 });
  assert.deepEqual(osmRefFromFeatureId(1234562), { osmType: "way", osmId: 123456 });
  assert.deepEqual(osmRefFromFeatureId("37216426541"), { osmType: "node", osmId: 3721642654 });
});

test("base-map icon IDs: anything else is ignored", () => {
  for (const bad of [undefined, null, 0, 5, -11, 1.5, 1234560, 1234564, "abc", {}]) {
    assert.equal(osmRefFromFeatureId(bad), null, String(bad));
  }
});

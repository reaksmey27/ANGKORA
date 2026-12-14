import test from "node:test";
import assert from "node:assert/strict";
import { isCoordinateInCambodia } from "./utils/cambodiaGeo.js";
test("isCoordinateInCambodia accepts major Cambodian cities and border towns", () => {
  assert.equal(isCoordinateInCambodia(11.5564, 104.9282), true);
  assert.equal(isCoordinateInCambodia(13.3671, 103.8448), true);
  assert.equal(isCoordinateInCambodia(13.0957, 103.2022), true);
  assert.equal(isCoordinateInCambodia(10.6093, 103.5296), true);
  assert.equal(isCoordinateInCambodia(10.6104, 104.1814), true);
  assert.equal(isCoordinateInCambodia(13.656, 102.564), true);
  assert.equal(isCoordinateInCambodia(11.074, 106.178), true);
  assert.equal(isCoordinateInCambodia(12.455, 107.188), true);
  assert.equal(isCoordinateInCambodia(13.739, 106.987), true);
});
test("isCoordinateInCambodia rejects neighboring countries and foreign locations", () => {
  assert.equal(isCoordinateInCambodia(13.7563, 100.5018), false);
  assert.equal(isCoordinateInCambodia(12.2428, 102.5175), false);
  assert.equal(isCoordinateInCambodia(10.8231, 106.6297), false);
  assert.equal(isCoordinateInCambodia(10.7002, 105.1182), false);
  assert.equal(isCoordinateInCambodia(10.2289, 103.9572), false);
  assert.equal(isCoordinateInCambodia(15.1202, 105.7989), false);
  assert.equal(isCoordinateInCambodia(35.6762, 139.6503), false);
});

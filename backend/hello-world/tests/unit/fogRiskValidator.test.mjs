import test from "node:test";
import assert from "node:assert/strict";

import {
  validateFogRiskRequest,
} from "../../.test-build/validators/fogRisk.validator.js";

function validRequest() {
  return {
    route: {
      coordinates: [
        { latitude: 25.6093, longitude: 85.1376 },
        { latitude: 26.1209, longitude: 85.3647 },
      ],
      totalDistanceMeters: 70000,
      totalDurationSeconds: 5400,
      steps: [
        {
          distanceMeters: 70000,
          durationSeconds: 5400,
        },
      ],
      departureTime: "2026-12-20T14:00:00+05:30",
    },
  };
}

test("accepts a valid fog risk request", () => {
  const result = validateFogRiskRequest(validRequest());

  assert.equal(result.valid, true);

  if (result.valid) {
    assert.equal(result.data.route.coordinates.length, 2);
    assert.ok(result.data.route.departureTime instanceof Date);
  }
});

test("rejects a non-object request", () => {
  assert.equal(validateFogRiskRequest(null).valid, false);
  assert.equal(validateFogRiskRequest("invalid").valid, false);
});

test("rejects a missing route", () => {
  const result = validateFogRiskRequest({});
  assert.equal(result.valid, false);
});

test("rejects unsupported top-level fields", () => {
  const request = validRequest();
  request.extra = true;

  assert.equal(validateFogRiskRequest(request).valid, false);
});

test("rejects invalid latitude", () => {
  const request = validRequest();
  request.route.coordinates[0].latitude = 95;

  assert.equal(validateFogRiskRequest(request).valid, false);
});

test("rejects invalid longitude", () => {
  const request = validRequest();
  request.route.coordinates[0].longitude = 200;

  assert.equal(validateFogRiskRequest(request).valid, false);
});

test("rejects fewer than two coordinates", () => {
  const request = validRequest();
  request.route.coordinates = [
    { latitude: 25.6, longitude: 85.1 },
  ];

  assert.equal(validateFogRiskRequest(request).valid, false);
});

test("rejects more than 5000 coordinates", () => {
  const request = validRequest();

  request.route.coordinates = Array.from(
    { length: 5001 },
    () => ({ latitude: 25.6, longitude: 85.1 }),
  );

  assert.equal(validateFogRiskRequest(request).valid, false);
});

test("rejects an empty steps array", () => {
  const request = validRequest();
  request.route.steps = [];

  assert.equal(validateFogRiskRequest(request).valid, false);
});

test("rejects invalid step distance", () => {
  const request = validRequest();
  request.route.steps[0].distanceMeters = -10;

  assert.equal(validateFogRiskRequest(request).valid, false);
});

test("rejects invalid step duration", () => {
  const request = validRequest();
  request.route.steps[0].durationSeconds = 0;

  assert.equal(validateFogRiskRequest(request).valid, false);
});

test("rejects invalid route distance", () => {
  const request = validRequest();
  request.route.totalDistanceMeters = -100;

  assert.equal(validateFogRiskRequest(request).valid, false);
});

test("rejects invalid route duration", () => {
  const request = validRequest();
  request.route.totalDurationSeconds = NaN;

  assert.equal(validateFogRiskRequest(request).valid, false);
});

test("rejects invalid departure time", () => {
  const request = validRequest();
  request.route.departureTime = "not-a-date";

  assert.equal(validateFogRiskRequest(request).valid, false);
});

test("rejects unsupported route fields", () => {
  const request = validRequest();
  request.route.extra = "unexpected";

  assert.equal(validateFogRiskRequest(request).valid, false);
});

import test from "node:test";
import assert from "node:assert/strict";
import { segmentRoute } from "../../.test-build/services/routeSegmentation.services.js";

const departureTime = new Date("2026-12-20T10:00:00.000Z");

function createRoute(overrides = {}) {
  return {
    coordinates: [
      { latitude: 25.5941, longitude: 85.1376 },
      { latitude: 25.6000, longitude: 85.2000 },
      { latitude: 25.6100, longitude: 85.2700 },
    ],
    totalDistanceMeters: 10_000,
    totalDurationSeconds: 1_200,
    steps: [
      { distanceMeters: 4_000, durationSeconds: 360 },
      { distanceMeters: 6_000, durationSeconds: 840 },
    ],
    departureTime,
    ...overrides,
  };
}

test("includes route start and destination", () => {
  const result = segmentRoute(createRoute());

  assert.equal(result.samples[0].distanceAlongRouteMeters, 0);
  assert.equal(
    result.samples.at(-1).distanceAlongRouteMeters,
    10_000,
  );
});

test("uses 5 km interval for a 10 km route", () => {
  const result = segmentRoute(createRoute());

  assert.equal(result.samples.length, 3);
  assert.equal(result.samples[1].distanceAlongRouteMeters, 5_000);
});

test("does not exceed 30 sampling points", () => {
  const result = segmentRoute(
    createRoute({
      totalDistanceMeters: 200_000,
      totalDurationSeconds: 14_400,
      steps: [],
    }),
  );

  assert.ok(result.samples.length <= 30);
  assert.equal(result.samples[0].distanceAlongRouteMeters, 0);
  assert.equal(
    result.samples.at(-1).distanceAlongRouteMeters,
    200_000,
  );
});

test("uses Google step durations for ETA", () => {
  const result = segmentRoute(createRoute());

  assert.equal(result.etaSource, "route_steps");

  // First 4 km takes 6 minutes.
// Remaining 1 km takes 2 minutes 20 seconds.
// Expected arrival: 8 minutes 20 seconds after departure.
  assert.equal(
    result.samples[1].arrivalTime.toISOString(),
    "2026-12-20T10:08:20.000Z",
  );
});

test("falls back to proportional ETA when steps are unavailable", () => {
  const result = segmentRoute(
    createRoute({ steps: [] }),
  );

  assert.equal(result.etaSource, "proportional_fallback");

  assert.equal(
    result.samples[1].arrivalTime.toISOString(),
    "2026-12-20T10:10:00.000Z",
  );
});

test("rejects invalid route geometry", () => {
  assert.throws(
    () =>
      segmentRoute(
        createRoute({
          coordinates: [
            { latitude: 100, longitude: 85 },
            { latitude: 25, longitude: 86 },
          ],
        }),
      ),
    /Invalid route coordinate/,
  );
});


test("handles a route shorter than 5 km", () => {
  const result = segmentRoute(
    createRoute({
      totalDistanceMeters: 3_000,
      totalDurationSeconds: 600,
      steps: [],
    }),
  );

  assert.equal(result.samples.length, 2);
  assert.equal(result.samples[0].distanceAlongRouteMeters, 0);
  assert.equal(
    result.samples[1].distanceAlongRouteMeters,
    3_000,
  );
  assert.equal(result.effectiveIntervalMeters, 5_000);
});

test("uses fallback when step duration is invalid", () => {
  const result = segmentRoute(
    createRoute({
      steps: [
        { distanceMeters: 4_000, durationSeconds: -360 },
        { distanceMeters: 6_000, durationSeconds: 840 },
      ],
    }),
  );

  assert.equal(result.etaSource, "proportional_fallback");
});

test("handles duplicate consecutive coordinates", () => {
  const result = segmentRoute(
    createRoute({
      coordinates: [
        { latitude: 25.5941, longitude: 85.1376 },
        { latitude: 25.5941, longitude: 85.1376 },
        { latitude: 25.6000, longitude: 85.2000 },
        { latitude: 25.6000, longitude: 85.2000 },
        { latitude: 25.6100, longitude: 85.2700 },
      ],
      steps: [],
    }),
  );

  assert.ok(result.samples.length >= 2);

  for (const sample of result.samples) {
    assert.ok(Number.isFinite(sample.coordinate.latitude));
    assert.ok(Number.isFinite(sample.coordinate.longitude));
  }
});

test("increases sampling interval for long routes", () => {
  const result = segmentRoute(
    createRoute({
      totalDistanceMeters: 200_000,
      totalDurationSeconds: 14_400,
      steps: [],
    }),
  );

  assert.ok(result.effectiveIntervalMeters > 5_000);
  assert.ok(result.samples.length <= 30);
  assert.equal(result.samples.length, 30);
});

test("uses fallback when step distances are inconsistent", () => {
  const result = segmentRoute(
    createRoute({
      steps: [
        { distanceMeters: 4_000, durationSeconds: 360 },
        { distanceMeters: 5_000, durationSeconds: 840 },
      ],
    }),
  );

  assert.equal(result.etaSource, "proportional_fallback");
});


import test from "node:test";
import assert from "node:assert/strict";

import {
  matchWeatherToRouteSamples,
} from "../../.test-build/services/weatherMatching.services.js";

function createSample(sampleIndex, arrivalTime) {
  return {
    sampleIndex,
    coordinate: {
      latitude: 25.6,
      longitude: 85.1,
    },
    distanceAlongRouteMeters: sampleIndex * 5000,
    arrivalTime: new Date(arrivalTime),
  };
}

function createForecast(sampleIndex, times, overrides = {}) {
  return {
    sampleIndex,
    coordinate: {
      latitude: 25.6,
      longitude: 85.1,
    },
    hourly: {
      time: times,
      visibility: times.map(() => 500),
      relativeHumidity: times.map(() => 90),
      temperature: times.map(() => 15),
      dewPoint: times.map(() => 14),
      ...overrides,
    },
  };
}

test("matches forecast at the exact arrival hour", () => {
  const samples = [
    createSample(0, "2026-12-20T10:00:00+05:30"),
  ];

  const forecasts = [
    createForecast(0, [
      "2026-12-20T09:00",
      "2026-12-20T10:00",
      "2026-12-20T11:00",
    ]),
  ];

  const result = matchWeatherToRouteSamples(samples, forecasts);

  assert.equal(result[0].status, "available");
  assert.equal(result[0].visibility, 500);
  assert.equal(result[0].forecastTime.toISOString(),
    "2026-12-20T04:30:00.000Z");
});

test("selects the closest forecast when arrival is between hours", () => {
  const samples = [
    createSample(0, "2026-12-20T10:40:00+05:30"),
  ];

  const forecasts = [
    createForecast(
      0,
      ["2026-12-20T10:00", "2026-12-20T11:00"],
      {
        visibility: [300, 700],
      },
    ),
  ];

  const result = matchWeatherToRouteSamples(samples, forecasts);

  assert.equal(result[0].status, "available");
  assert.equal(result[0].visibility, 700);
});

test("marks forecast missing when arrival is outside the time window", () => {
  const samples = [
    createSample(0, "2026-12-20T12:00:00+05:30"),
  ];

  const forecasts = [
    createForecast(0, ["2026-12-20T10:00"]),
  ];

  const result = matchWeatherToRouteSamples(samples, forecasts);

  assert.equal(result[0].status, "missing");
  assert.equal(result[0].forecastTime, null);
  assert.equal(result[0].visibility, null);
});

test("preserves missing visibility instead of treating it as clear", () => {
  const samples = [
    createSample(0, "2026-12-20T10:00:00+05:30"),
  ];

  const forecasts = [
    createForecast(
      0,
      ["2026-12-20T10:00"],
      {
        visibility: [null],
      },
    ),
  ];

  const result = matchWeatherToRouteSamples(samples, forecasts);

  assert.equal(result[0].status, "available");
  assert.equal(result[0].visibility, null);
});

test("throws when sample and forecast counts do not match", () => {
  const samples = [
    createSample(0, "2026-12-20T10:00:00+05:30"),
  ];

  assert.throws(
    () => matchWeatherToRouteSamples(samples, []),
    /count do not match/,
  );
});

test("throws when forecast sample index does not match", () => {
  const samples = [
    createSample(0, "2026-12-20T10:00:00+05:30"),
  ];

  const forecasts = [
    createForecast(1, ["2026-12-20T10:00"]),
  ];

  assert.throws(
    () => matchWeatherToRouteSamples(samples, forecasts),
    /Forecast index mismatch/,
  );
});

test("throws when arrival time is invalid", () => {
  const samples = [
    createSample(0, "invalid-date"),
  ];

  const forecasts = [
    createForecast(0, ["2026-12-20T10:00"]),
  ];

  assert.throws(
    () => matchWeatherToRouteSamples(samples, forecasts),
    /Invalid arrival time/,
  );
});
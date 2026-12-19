import test, { afterEach } from "node:test";
import assert from "node:assert/strict";

import { fetchWeatherForecast } from "../../.test-build/services/weatherForecast.services.js";

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

function createSamples() {
  return [
    {
      sampleIndex: 0,
      coordinate: {
        latitude: 25.5941,
        longitude: 85.1376,
      },
      distanceAlongRouteMeters: 0,
      arrivalTime: new Date("2026-12-20T10:00:00Z"),
    },
    {
      sampleIndex: 1,
      coordinate: {
        latitude: 25.6,
        longitude: 85.2,
      },
      distanceAlongRouteMeters: 5_000,
      arrivalTime: new Date("2026-12-20T10:10:00Z"),
    },
  ];
}

function createLocationResponse() {
  return {
    timezone: "Asia/Kolkata",
    hourly: {
      time: ["2026-12-20T10:00", "2026-12-20T11:00"],
      visibility: [5_000, 3_000],
      relative_humidity_2m: [85, 90],
      temperature_2m: [20, 19],
      dew_point_2m: [17, 18],
    },
  };
}

test("fetches and maps batched weather forecasts", async () => {
  globalThis.fetch = async (url) => {
    assert.ok(String(url).includes("latitude="));
    assert.ok(String(url).includes("longitude="));

    return {
      ok: true,
      json: async () => [
        createLocationResponse(),
        createLocationResponse(),
      ],
    };
  };

  const result = await fetchWeatherForecast(createSamples());

  assert.equal(result.provider, "open-meteo");
  assert.equal(result.locations.length, 2);
  assert.equal(result.locations[0].sampleIndex, 0);
  assert.equal(result.locations[1].sampleIndex, 1);
  assert.equal(result.locations[0].hourly.visibility[0], 5_000);
});

test("rejects empty route samples", async () => {
  await assert.rejects(
    () => fetchWeatherForecast([]),
    /At least one route sample is required/,
  );
});

test("rejects failed HTTP responses", async () => {
  globalThis.fetch = async () => ({
    ok: false,
    status: 503,
  });

  await assert.rejects(
    () => fetchWeatherForecast(createSamples()),
    /status 503/,
  );
});

test("rejects mismatched response count", async () => {
  globalThis.fetch = async () => ({
    ok: true,
    json: async () => [createLocationResponse()],
  });

  await assert.rejects(
    () => fetchWeatherForecast(createSamples()),
    /response count does not match/,
  );
});

test("rejects malformed hourly weather data", async () => {
  globalThis.fetch = async () => ({
    ok: true,
    json: async () => [
      createLocationResponse(),
      {
        timezone: "Asia/Kolkata",
        hourly: {
          time: ["2026-12-20T10:00"],
          visibility: [],
          relative_humidity_2m: [85],
          temperature_2m: [20],
          dew_point_2m: [17],
        },
      },
    ],
  });

  await assert.rejects(
    () => fetchWeatherForecast(createSamples()),
    /Invalid Open-Meteo field: visibility/,
  );
});

test("propagates network failures", async () => {
  globalThis.fetch = async () => {
    throw new Error("Network unavailable");
  };

  await assert.rejects(
    () => fetchWeatherForecast(createSamples()),
    /Network unavailable/,
  );
});

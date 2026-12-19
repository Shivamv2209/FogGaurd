
import test from "node:test";
import assert from "node:assert/strict";

import {
  analyzeRouteFogRisk,
} from "../../.test-build/services/fogRiskPipeline.services.js";

function createRouteInput() {
  return {
    route: {
      coordinates: [
        { latitude: 25.6, longitude: 85.1 },
        { latitude: 25.69, longitude: 85.1 },
      ],
      totalDistanceMeters: 10000,
      totalDurationSeconds: 6000,
      steps: [
        {
          distanceMeters: 10000,
          durationSeconds: 6000,
        },
      ],
      departureTime: new Date("2026-12-20T10:00:00+05:30"),
    },
  };
}

function createWeatherLocation(visibility) {
  return {
    timezone: "Asia/Kolkata",
    hourly: {
      time: [
        "2026-12-20T10:00",
        "2026-12-20T11:00",
        "2026-12-20T12:00",
      ],
      visibility,
      relative_humidity_2m: [95, 95, 90],
      temperature_2m: [12, 12, 14],
      dew_point_2m: [11, 11, 12],
    },
  };
}

function createWeatherResponse(visibilityValues) {
  return visibilityValues.map((visibility) =>
    createWeatherLocation(visibility),
  );
}

function mockFetch(responseBody, options = {}) {
  const originalFetch = globalThis.fetch;

  globalThis.fetch = async () => {
    if (options.shouldFail) {
      return {
        ok: false,
        status: 503,
      };
    }

    return {
      ok: true,
      status: 200,
      json: async () => responseBody,
    };
  };

  return () => {
    globalThis.fetch = originalFetch;
  };
}

test("successfully executes the complete fog risk pipeline", async () => {
  const restoreFetch = mockFetch(
    createWeatherResponse([
      [70, 70, 70],
      [150, 150, 150],
      [1200, 1200, 1200],
    ]),
  );

  try {
    const result = await analyzeRouteFogRisk(createRouteInput());

    assert.equal(result.route.samples.length, 3);
    assert.equal(result.weatherAtArrival.length, 3);
    assert.equal(result.sampleAssessments.length, 3);
    assert.equal(result.segments.length, 2);

    assert.equal(result.segments[0].riskLevel, "severe");
    assert.equal(result.segments[1].riskLevel, "high");
  } finally {
    restoreFetch();
  }
});

test("preserves the correct sample-to-weather mapping", async () => {
  const restoreFetch = mockFetch(
    createWeatherResponse([
      [70, 70, 70],
      [150, 150, 150],
      [1200, 1200, 1200],
    ]),
  );

  try {
    const result = await analyzeRouteFogRisk(createRouteInput());

    assert.deepEqual(
      result.weatherAtArrival.map((weather) => weather.sampleIndex),
      [0, 1, 2],
    );

    assert.deepEqual(
      result.weatherAtArrival.map((weather) => weather.visibility),
      [70, 150, 1200],
    );

    assert.deepEqual(
      result.sampleAssessments.map(
        (item) => item.assessment.riskLevel,
      ),
      ["severe", "high", "low"],
    );
  } finally {
    restoreFetch();
  }
});

test("propagates severe visibility into the corresponding route segment", async () => {
  const restoreFetch = mockFetch(
    createWeatherResponse([
      [1500, 1500, 1500],
      [40, 40, 40],
      [1500, 1500, 1500],
    ]),
  );

  try {
    const result = await analyzeRouteFogRisk(createRouteInput());

    assert.equal(result.sampleAssessments[1].assessment.riskLevel, "severe");

    assert.equal(result.segments[0].riskLevel, "severe");
    assert.equal(result.segments[1].riskLevel, "severe");

    assert.equal(result.segments[0].minVisibilityMeters, 40);
    assert.equal(result.segments[1].minVisibilityMeters, 40);
  } finally {
    restoreFetch();
  }
});

test("treats missing visibility as unknown instead of low risk", async () => {
  const restoreFetch = mockFetch(
    createWeatherResponse([
      [1500, 1500, 1500],
      [null, null, null],
      [1500, 1500, 1500],
    ]),
  );

  try {
    const result = await analyzeRouteFogRisk(createRouteInput());

    assert.equal(
      result.sampleAssessments[1].assessment.riskLevel,
      "unknown",
    );

    assert.equal(result.segments[0].riskLevel, "low");
    assert.equal(result.segments[1].riskLevel, "low");

    assert.equal(result.segments[0].confidence, "partial");
    assert.equal(result.segments[1].confidence, "partial");
  } finally {
    restoreFetch();
  }
});

test("propagates Open-Meteo API failures instead of returning a risk result", async () => {
  const restoreFetch = mockFetch(null, {
    shouldFail: true,
  });

  try {
    await assert.rejects(
      () => analyzeRouteFogRisk(createRouteInput()),
      /Open-Meteo request failed with status 503/,
    );
  } finally {
    restoreFetch();
  }
});

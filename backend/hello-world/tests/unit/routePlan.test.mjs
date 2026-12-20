import { describe, it, beforeEach } from "node:test";
import assert from "node:assert/strict";

import {
  createRoutePlanHandler,
} from "../../.test-build/handlers/routePlan.js";

const validBody = {
  origin: {
    latitude: 25.5941,
    longitude: 85.1376,
  },
  destination: {
    latitude: 23.3441,
    longitude: 85.3096,
  },
  departureTime: "2026-12-20T18:00:00+05:30",
};

const createEvent = (body) => ({
  httpMethod: "POST",
  resource: "/routes/plan",
  body: JSON.stringify(body),
});

describe("Route plan handler", () => {
  let getDrivingRoute;
  let analyzeRouteFogRisk;
  let handler;

  beforeEach(() => {
    getDrivingRoute = async () => ({
      coordinates: [],
      totalDistanceMeters: 10000,
      totalDurationSeconds: 1200,
      steps: [],
      departureTime: new Date(validBody.departureTime),
    });

    analyzeRouteFogRisk = async () => ({
      segments: [],
      sampleAssessments: [],
    });

    handler = createRoutePlanHandler({
      getDrivingRoute,
      analyzeRouteFogRisk,
    });
  });

  it("returns 200 when route and fog analysis succeed", async () => {
    const result = await handler(createEvent(validBody));

    assert.equal(result.statusCode, 200);

    const body = JSON.parse(result.body);

    assert.equal(
      body.message,
      "Journey route and fog analysis completed.",
    );

    assert.ok(body.data.route);
    assert.ok(body.data.fogAnalysis);
  });

  it("returns 400 for invalid request data", async () => {
    const invalidBody = {
      ...validBody,
      origin: {
        latitude: 120,
        longitude: 85.1376,
      },
    };

    const result = await handler(createEvent(invalidBody));

    assert.equal(result.statusCode, 400);
  });

  it("returns 502 when route service fails", async () => {
    handler = createRoutePlanHandler({
      getDrivingRoute: async () => {
        throw new Error("Google Routes unavailable");
      },
      analyzeRouteFogRisk,
    });

    const result = await handler(createEvent(validBody));

    assert.equal(result.statusCode, 502);
  });
});

import { test, before, after } from "node:test";
import assert from "node:assert/strict";

import {
  SecretsManagerClient,
} from "@aws-sdk/client-secrets-manager";

let getDrivingRoute;
let originalFetch;
let originalSend;

const encodedPolyline = "_p~iF~ps|U_ulLnnqC_mqNvxq`@";

const googleResponse = {
  routes: [
    {
      distanceMeters: 4200,
      duration: "900s",
      polyline: {
        encodedPolyline,
      },
      legs: [
        {
          steps: [
            {
              distanceMeters: 2000,
              staticDuration: "400s",
            },
            {
              distanceMeters: 2200,
              staticDuration: "500s",
            },
          ],
        },
      ],
    },
  ],
};

before(async () => {
  process.env.GOOGLE_ROUTES_SECRET_NAME =
    "fogguard/google-routes-api-key";

  originalFetch = globalThis.fetch;
  originalSend = SecretsManagerClient.prototype.send;

  SecretsManagerClient.prototype.send = async () => ({
    SecretString: JSON.stringify({
      GOOGLE_ROUTES_API_KEY: "test-google-routes-key",
    }),
  });

  ({ getDrivingRoute } = await import(
    "../../.test-build/services/googleRoutes.services.js"
  ));
});

after(() => {
  globalThis.fetch = originalFetch;
  SecretsManagerClient.prototype.send = originalSend;
});

test("generates a valid RouteInput from Google Routes response", async () => {
  globalThis.fetch = async () =>
    new Response(JSON.stringify(googleResponse), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });

  const departureTime = new Date("2026-12-20T12:00:00+05:30");

  const result = await getDrivingRoute({
    origin: {
      latitude: 25.5941,
      longitude: 85.1376,
    },
    destination: {
      latitude: 25.6200,
      longitude: 85.1000,
    },
    departureTime,
  });

  assert.equal(result.totalDistanceMeters, 4200);
  assert.equal(result.totalDurationSeconds, 900);
  assert.equal(result.steps.length, 2);
  assert.equal(result.steps[0].durationSeconds, 400);
  assert.equal(result.steps[1].durationSeconds, 500);
  assert.equal(result.departureTime, departureTime);

  assert.ok(result.coordinates.length >= 2);

  assert.equal(
    result.coordinates[0].latitude,
    38.5,
  );

  assert.equal(
    result.coordinates[0].longitude,
    -120.2,
  );
});

test("rejects invalid origin coordinates", async () => {
  await assert.rejects(
    () =>
      getDrivingRoute({
        origin: {
          latitude: 100,
          longitude: 85,
        },
        destination: {
          latitude: 25,
          longitude: 85,
        },
        departureTime: new Date(),
      }),
    /Invalid origin coordinates/,
  );
});

test("rejects invalid departure time", async () => {
  await assert.rejects(
    () =>
      getDrivingRoute({
        origin: {
          latitude: 25,
          longitude: 85,
        },
        destination: {
          latitude: 26,
          longitude: 86,
        },
        departureTime: new Date("invalid"),
      }),
    /Invalid departure time/,
  );
});

test("rejects unsuccessful Google Routes API response", async () => {
  globalThis.fetch = async () =>
    new Response("API error", {
      status: 403,
    });

  await assert.rejects(
    () =>
      getDrivingRoute({
        origin: {
          latitude: 25,
          longitude: 85,
        },
        destination: {
          latitude: 26,
          longitude: 86,
        },
        departureTime: new Date(),
      }),
    /Google Routes API request failed with status 403/,
  );
});

test("rejects response with no available route", async () => {
  globalThis.fetch = async () =>
    new Response(JSON.stringify({ routes: [] }), {
      status: 200,
    });

  await assert.rejects(
    () =>
      getDrivingRoute({
        origin: {
          latitude: 25,
          longitude: 85,
        },
        destination: {
          latitude: 26,
          longitude: 86,
        },
        departureTime: new Date(),
      }),
    /Google Routes API returned no route/,
  );
});

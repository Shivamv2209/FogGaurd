import test from "node:test";
import assert from "node:assert/strict";
import { handler } from "../../../.aws-sam/build/JourneyFunction/journey.js";

const createEvent = (method, body = null, journeyId = null) => ({
  httpMethod: method,
  resource: journeyId ? "/journeys/{journeyId}" : "/journeys",
  pathParameters: journeyId ? { journeyId } : null,
  body: body ? JSON.stringify(body) : null,
});

test("POST /journeys rejects missing deviceId", async () => {
  const result = await handler(
    createEvent("POST", {
      origin: { latitude: 25.59, longitude: 85.13, name: "Patna" },
      destination: { latitude: 26.12, longitude: 85.36, name: "Muzaffarpur" },
    })
  );

  assert.equal(result.statusCode, 400);
});

test("POST /journeys rejects invalid coordinates", async () => {
  const result = await handler(
    createEvent("POST", {
      deviceId: "test-device",
      origin: { latitude: 120, longitude: 85.13, name: "Patna" },
      destination: { latitude: 26.12, longitude: 85.36, name: "Muzaffarpur" },
    })
  );

  assert.equal(result.statusCode, 400);
});

test("PATCH /journeys/{journeyId} rejects invalid status", async () => {
  const result = await handler(
    createEvent("PATCH", { status: "paused" }, "test-journey")
  );

  assert.equal(result.statusCode, 400);
});

test("Unknown endpoint returns 404", async () => {
  const result = await handler({
    httpMethod: "DELETE",
    resource: "/journeys/{journeyId}",
    pathParameters: { journeyId: "test-journey" },
    body: null,
  });

  assert.equal(result.statusCode, 404);
});


import { describe, it, beforeEach } from "node:test";
import assert from "node:assert/strict";

import {
  createPlaceDetailsHandler,
} from "../../.test-build/handlers/placeDetails.js";

const validBody = {
  placeId: "test-place-id",
  sessionToken: "test-session-token-123456",
};

const createEvent = (body) => ({
  httpMethod: "POST",
  resource: "/places/details",
  body: JSON.stringify(body),
});

describe("Place details handler", () => {
  let getPlaceDetails;
  let handler;

  beforeEach(() => {
    getPlaceDetails = async () => ({
      placeId: "test-place-id",
      name: "Patna Junction",
      address: "Patna, Bihar, India",
      location: {
        latitude: 25.5941,
        longitude: 85.1376,
      },
    });

    handler = createPlaceDetailsHandler({
      getPlaceDetails,
    });
  });

  it("returns 200 with place details for valid input", async () => {
    const result = await handler(createEvent(validBody));

    assert.equal(result.statusCode, 200);

    const body = JSON.parse(result.body);

    assert.equal(body.data.place.name, "Patna Junction");
    assert.equal(
      body.data.place.location.latitude,
      25.5941,
    );
    assert.equal(
      body.data.place.location.longitude,
      85.1376,
    );
  });

  it("returns 400 when place ID is missing", async () => {
    const result = await handler(
      createEvent({
        sessionToken: validBody.sessionToken,
      }),
    );

    assert.equal(result.statusCode, 400);
  });

  it("returns 400 when session token is missing", async () => {
    const result = await handler(
      createEvent({
        placeId: validBody.placeId,
      }),
    );

    assert.equal(result.statusCode, 400);
  });

  it("returns 502 when Google Place Details fails", async () => {
    handler = createPlaceDetailsHandler({
      getPlaceDetails: async () => {
        throw new Error("Google Places unavailable");
      },
    });

    const result = await handler(createEvent(validBody));

    assert.equal(result.statusCode, 502);
  });

  it("returns 404 for an unknown endpoint", async () => {
    const result = await handler({
      httpMethod: "POST",
      resource: "/unknown",
      body: JSON.stringify(validBody),
    });

    assert.equal(result.statusCode, 404);
  });
});

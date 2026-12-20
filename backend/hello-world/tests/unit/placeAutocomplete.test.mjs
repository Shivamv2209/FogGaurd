
import { describe, it, beforeEach } from "node:test";
import assert from "node:assert/strict";

import {
  createPlaceAutocompleteHandler,
} from "../../.test-build/handlers/placeAutocomplete.js";

const validBody = {
  input: "Patna Junction",
  sessionToken: "test-session-token-123456",
};

const createEvent = (body) => ({
  httpMethod: "POST",
  resource: "/places/autocomplete",
  body: JSON.stringify(body),
});

describe("Place autocomplete handler", () => {
  let autocompletePlaces;
  let handler;

  beforeEach(() => {
    autocompletePlaces = async () => [
      {
        placeId: "test-place-id",
        mainText: "Patna Junction",
        secondaryText: "Patna, Bihar, India",
        fullText: "Patna Junction, Patna, Bihar, India",
      },
    ];

    handler = createPlaceAutocompleteHandler({
      autocompletePlaces,
    });
  });

  it("returns 200 with suggestions for valid input", async () => {
    const result = await handler(createEvent(validBody));

    assert.equal(result.statusCode, 200);

    const body = JSON.parse(result.body);

    assert.equal(body.data.suggestions.length, 1);
    assert.equal(
      body.data.suggestions[0].mainText,
      "Patna Junction",
    );
  });

  it("returns 400 when search input is missing", async () => {
    const result = await handler(
      createEvent({
        sessionToken: validBody.sessionToken,
      }),
    );

    assert.equal(result.statusCode, 400);
  });

  it("returns 400 when search input is too short", async () => {
    const result = await handler(
      createEvent({
        ...validBody,
        input: "P",
      }),
    );

    assert.equal(result.statusCode, 400);
  });

  it("returns 400 when session token is missing", async () => {
    const result = await handler(
      createEvent({
        input: "Patna Junction",
      }),
    );

    assert.equal(result.statusCode, 400);
  });

  it("returns 502 when Google Places fails", async () => {
    handler = createPlaceAutocompleteHandler({
      autocompletePlaces: async () => {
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

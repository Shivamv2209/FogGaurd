import type {
  APIGatewayProxyEvent,
  APIGatewayProxyResult,
} from "aws-lambda";

import { autocompletePlaces } from "../services/googlePlaces.services.js";

type Dependencies = {
  autocompletePlaces: typeof autocompletePlaces;
};

const response = (
  statusCode: number,
  data: Record<string, unknown>,
): APIGatewayProxyResult => ({
  statusCode,
  headers: {
    "Content-Type": "application/json",
  },
  body: JSON.stringify(data),
});

const parseBody = (body: string | null): unknown => {
  if (!body) return null;

  try {
    return JSON.parse(body);
  } catch {
    return null;
  }
};

export const createPlaceAutocompleteHandler = (
  dependencies: Dependencies = { autocompletePlaces },
) => {
  return async (
    event: APIGatewayProxyEvent,
  ): Promise<APIGatewayProxyResult> => {
    if (
      event.httpMethod !== "POST" ||
      event.resource !== "/places/autocomplete"
    ) {
      return response(404, { message: "Endpoint not found." });
    }

    const body = parseBody(event.body);

    if (
      typeof body !== "object" ||
      body === null ||
      typeof (body as Record<string, unknown>).input !== "string" ||
      typeof (body as Record<string, unknown>).sessionToken !== "string"
    ) {
      return response(400, {
        message: "Search input and session token are required.",
      });
    }

    const { input, sessionToken } =
      body as { input: string; sessionToken: string };

    if (input.trim().length < 2 || input.trim().length > 200) {
      return response(400, {
        message: "Search input must contain 2 to 200 characters.",
      });
    }

    try {
      const suggestions = await dependencies.autocompletePlaces(
        input,
        sessionToken,
      );

      return response(200, {
        message: "Place suggestions retrieved.",
        data: { suggestions },
      });
    } catch (error) {
      console.error("Place autocomplete error:", error);

      return response(502, {
        message: "Destination search could not be completed.",
      });
    }
  };
};

export const handler = createPlaceAutocompleteHandler();

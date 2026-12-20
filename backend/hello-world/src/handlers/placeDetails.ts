import type {
  APIGatewayProxyEvent,
  APIGatewayProxyResult,
} from "aws-lambda";

import { getPlaceDetails } from "../services/googlePlaces.services.js";

type Dependencies = {
  getPlaceDetails: typeof getPlaceDetails;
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

export const createPlaceDetailsHandler = (
  dependencies: Dependencies = { getPlaceDetails },
) => {
  return async (
    event: APIGatewayProxyEvent,
  ): Promise<APIGatewayProxyResult> => {
    if (
      event.httpMethod !== "POST" ||
      event.resource !== "/places/details"
    ) {
      return response(404, { message: "Endpoint not found." });
    }

    const body = parseBody(event.body);

    if (
      typeof body !== "object" ||
      body === null ||
      typeof (body as Record<string, unknown>).placeId !== "string" ||
      typeof (body as Record<string, unknown>).sessionToken !== "string"
    ) {
      return response(400, {
        message: "Place ID and session token are required.",
      });
    }

    const { placeId, sessionToken } =
      body as { placeId: string; sessionToken: string };

    try {
      const place = await dependencies.getPlaceDetails(
        placeId,
        sessionToken,
      );

      return response(200, {
        message: "Place details retrieved.",
        data: { place },
      });
    } catch (error) {
      console.error("Place details error:", error);

      return response(502, {
        message: "Selected destination could not be retrieved.",
      });
    }
  };
};

export const handler = createPlaceDetailsHandler();

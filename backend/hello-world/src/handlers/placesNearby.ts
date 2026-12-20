import type {
  APIGatewayProxyEvent,
  APIGatewayProxyResult,
} from "aws-lambda";

import {
  findNearbyStoppingPlaces,
} from "../services/googlePlaces.services.js";

type Dependencies = {
  findNearbyStoppingPlaces: typeof findNearbyStoppingPlaces;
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

export const createPlacesNearbyHandler = (
  dependencies: Dependencies = { findNearbyStoppingPlaces },
) => {
  return async (
    event: APIGatewayProxyEvent,
  ): Promise<APIGatewayProxyResult> => {
    if (
      event.httpMethod !== "POST" ||
      event.resource !== "/places/nearby"
    ) {
      return response(404, { message: "Endpoint not found." });
    }

    const body = parseBody(event.body);

    if (typeof body !== "object" || body === null) {
      return response(400, { message: "Invalid request body." });
    }

    const { latitude, longitude } =
      body as Record<string, unknown>;

    if (
      typeof latitude !== "number" ||
      typeof longitude !== "number" ||
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      return response(400, {
        message: "Valid latitude and longitude are required.",
      });
    }

    try {
      const places =
        await dependencies.findNearbyStoppingPlaces(
          latitude,
          longitude,
        );

      return response(200, {
        message: "Nearby stopping places retrieved.",
        data: {
          places,
          recommendedPlace: places[0] ?? null,
        },
      });
    } catch (error) {
      console.error("Nearby places error:", error);

      return response(502, {
        message: "Nearby stopping places could not be retrieved.",
      });
    }
  };
};

export const handler = createPlacesNearbyHandler();

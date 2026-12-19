
import type {
  APIGatewayProxyEvent,
  APIGatewayProxyResult,
} from "aws-lambda";

import {
  validateCreateJourney,
  validateUpdateJourney,
} from "../validators/journey.validator";

import {
  createJourney,
  getJourney,
  updateJourney,
  JourneyNotFoundError,
  JourneyConflictError,
} from "../services/journey.services";

const response = (
  statusCode: number,
  data: Record<string, unknown>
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

export const handler = async (
  event: APIGatewayProxyEvent
): Promise<APIGatewayProxyResult> => {
  const method = event.httpMethod;
  const journeyId = event.pathParameters?.journeyId;

  const isCreateRoute =
    method === "POST" && event.resource === "/journeys";

  const isGetRoute =
    method === "GET" && Boolean(journeyId);

  const isUpdateRoute =
    method === "PATCH" && Boolean(journeyId);

  // Reject unknown routes.
  if (!isCreateRoute && !isGetRoute && !isUpdateRoute) {
    return response(404, {
      message: "Endpoint not found.",
    });
  }

  try {
    // POST /journeys
    if (isCreateRoute) {
      const body = parseBody(event.body);

      const validation = validateCreateJourney(body);

      if (!validation.valid) {
        return response(400, {
          message: validation.error,
        });
      }

      const journey = await createJourney(validation.data);

      return response(201, {
        message: "Journey created successfully.",
        journey,
      });
    }

    // GET /journeys/{journeyId}
    if (isGetRoute) {
      const journey = await getJourney(journeyId!);

      return response(200, {
        journey,
      });
    }

    // PATCH /journeys/{journeyId}
    const body = parseBody(event.body);

    const validation = validateUpdateJourney(body);

    if (!validation.valid) {
      return response(400, {
        message: validation.error,
      });
    }

    const journey = await updateJourney(
      journeyId!,
      validation.data
    );

    return response(200, {
      message: "Journey updated successfully.",
      journey,
    });

  } catch (error) {
    if (error instanceof JourneyNotFoundError) {
      return response(404, {
        message: error.message,
      });
    }

    if (error instanceof JourneyConflictError) {
      return response(409, {
        message: error.message,
      });
    }

    console.error("Journey handler error:", error);

    return response(500, {
      message: "An unexpected error occurred.",
    });
  }
};

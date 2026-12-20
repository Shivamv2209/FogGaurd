import type {
  APIGatewayProxyEvent,
  APIGatewayProxyResult,
} from "aws-lambda";

import { validateGoogleRoutesRequest } from "../validators/googleRoutes.validator.js";
import { getDrivingRoute } from "../services/googleRoutes.services.js";
import { analyzeRouteFogRisk } from "../services/fogRiskPipeline.services.js";

type RoutePlanDependencies = {
  getDrivingRoute: typeof getDrivingRoute;
  analyzeRouteFogRisk: typeof analyzeRouteFogRisk;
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

export const createRoutePlanHandler = (
  dependencies: RoutePlanDependencies = {
    getDrivingRoute,
    analyzeRouteFogRisk,
  },
) => {
  return async (
    event: APIGatewayProxyEvent,
  ): Promise<APIGatewayProxyResult> => {
    if (
      event.httpMethod !== "POST" ||
      event.resource !== "/routes/plan"
    ) {
      return response(404, { message: "Endpoint not found." });
    }

    const validation = validateGoogleRoutesRequest(
      parseBody(event.body),
    );

    if (!validation.valid) {
      return response(400, { message: validation.error });
    }

    try {
      const route = await dependencies.getDrivingRoute(validation.data);
      const fogAnalysis = await dependencies.analyzeRouteFogRisk({ route });

      return response(200, {
        message: "Journey route and fog analysis completed.",
        data: { route, fogAnalysis },
      });
    } catch (error) {
      console.error("Route planning error:", error);

      return response(502, {
        message: "Journey route or fog analysis could not be completed.",
      });
    }
  };
};

export const handler = createRoutePlanHandler();

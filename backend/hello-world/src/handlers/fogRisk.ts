import type {
  APIGatewayProxyEvent,
  APIGatewayProxyResult,
} from "aws-lambda";

import { validateFogRiskRequest } from "../validators/fogRisk.validator";

import { analyzeRouteFogRisk } from "../services/fogRiskPipeline.services";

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

export const handler = async (
  event: APIGatewayProxyEvent,
): Promise<APIGatewayProxyResult> => {
  if (
    event.httpMethod !== "POST" ||
    event.resource !== "/fog-risk/analyze"
  ) {
    return response(404, {
      message: "Endpoint not found.",
    });
  }

  const body = parseBody(event.body);
  const validation = validateFogRiskRequest(body);

  if (!validation.valid) {
    return response(400, {
      message: validation.error,
    });
  }

  try {
    const result = await analyzeRouteFogRisk(validation.data);

    return response(200, {
      message: "Fog risk analysis completed.",
      data: result,
    });
  } catch (error) {
    console.error("Fog risk analysis error:", error);

    return response(502, {
      message: "Fog risk analysis could not be completed.",
    });
  }
};
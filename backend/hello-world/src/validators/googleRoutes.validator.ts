import type { GoogleRouteRequest } from "../services/googleRoutes.services.js";
import type { RouteCoordinate } from "../types/fogRisk.js";

export type GoogleRoutesValidationResult =
  | {
      valid: true;
      data: GoogleRouteRequest;
    }
  | {
      valid: false;
      error: string;
    };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validateCoordinate(
  value: unknown,
  field: string,
): RouteCoordinate | string {
  if (!isRecord(value)) {
    return `${field} must be an object`;
  }

  const allowedKeys = ["latitude", "longitude"];

  if (Object.keys(value).some((key) => !allowedKeys.includes(key))) {
    return `${field} contains unsupported fields`;
  }

  const { latitude, longitude } = value;

  if (
    typeof latitude !== "number" ||
    !Number.isFinite(latitude) ||
    latitude < -90 ||
    latitude > 90
  ) {
    return `${field}.latitude is invalid`;
  }

  if (
    typeof longitude !== "number" ||
    !Number.isFinite(longitude) ||
    longitude < -180 ||
    longitude > 180
  ) {
    return `${field}.longitude is invalid`;
  }

  return { latitude, longitude };
}

export function validateGoogleRoutesRequest(
  body: unknown,
): GoogleRoutesValidationResult {
  if (!isRecord(body)) {
    return { valid: false, error: "Request body must be an object" };
  }

  const allowedKeys = ["origin", "destination", "departureTime"];

  if (Object.keys(body).some((key) => !allowedKeys.includes(key))) {
    return { valid: false, error: "Request contains unsupported fields" };
  }

  const origin = validateCoordinate(body.origin, "origin");

  if (typeof origin === "string") {
    return { valid: false, error: origin };
  }

  const destination = validateCoordinate(body.destination, "destination");

  if (typeof destination === "string") {
    return { valid: false, error: destination };
  }

  if (
    typeof body.departureTime !== "string" ||
    !body.departureTime.trim() ||
    !Number.isFinite(Date.parse(body.departureTime))
  ) {
    return { valid: false, error: "departureTime must be a valid date string" };
  }

  return {
    valid: true,
    data: {
      origin,
      destination,
      departureTime: new Date(body.departureTime),
    },
  };
}

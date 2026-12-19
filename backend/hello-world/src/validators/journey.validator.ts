import type {
  CreateJourneyInput,
  Location,
  UpdateJourneyInput,
} from "../types/journey";

type ValidationResult<T> =
  | { valid: true; data: T }
  | { valid: false; error: string };

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const parseLocation = (value: unknown): Location | null => {
  if (!isObject(value)) return null;

  const { latitude, longitude, name } = value;

  if (
    typeof latitude !== "number" ||
    !Number.isFinite(latitude) ||
    latitude < -90 ||
    latitude > 90 ||
    typeof longitude !== "number" ||
    !Number.isFinite(longitude) ||
    longitude < -180 ||
    longitude > 180 ||
    typeof name !== "string" ||
    !name.trim()
  ) {
    return null;
  }

  return {
    latitude,
    longitude,
    name: name.trim(),
  };
};

export const validateCreateJourney = (
  body: unknown
): ValidationResult<CreateJourneyInput> => {
  if (!isObject(body)) {
    return { valid: false, error: "Request body must be an object." };
  }

  const allowedKeys = ["deviceId", "origin", "destination"];

  if (Object.keys(body).some((key) => !allowedKeys.includes(key))) {
    return { valid: false, error: "Request contains unsupported fields." };
  }

  if (
    typeof body.deviceId !== "string" ||
    !body.deviceId.trim() ||
    body.deviceId.length > 128
  ) {
    return { valid: false, error: "A valid deviceId is required." };
  }

  const origin = parseLocation(body.origin);
  const destination = parseLocation(body.destination);

  if (!origin || !destination) {
    return {
      valid: false,
      error: "Valid origin and destination locations are required.",
    };
  }

  return {
    valid: true,
    data: {
      deviceId: body.deviceId.trim(),
      origin,
      destination,
    },
  };
};

export const validateUpdateJourney = (
  body: unknown
): ValidationResult<UpdateJourneyInput> => {
  if (!isObject(body) || Object.keys(body).length === 0) {
    return { valid: false, error: "At least one update field is required." };
  }

  const allowedKeys = ["status", "destination"];

  if (Object.keys(body).some((key) => !allowedKeys.includes(key))) {
    return { valid: false, error: "Request contains unsupported fields." };
  }

  const result: UpdateJourneyInput = {};

  if (body.destination !== undefined) {
    const destination = parseLocation(body.destination);

    if (!destination) {
      return { valid: false, error: "Invalid destination." };
    }

    result.destination = destination;
  }

  if (body.status !== undefined) {
    if (body.status !== "completed" && body.status !== "cancelled") {
      return {
        valid: false,
        error: "Status must be completed or cancelled.",
      };
    }

    result.status = body.status;
  }

  return { valid: true, data: result };
};

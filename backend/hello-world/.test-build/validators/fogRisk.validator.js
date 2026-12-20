"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.validateFogRiskRequest = void 0;
const isObject = (value) => typeof value === "object" &&
    value !== null &&
    !Array.isArray(value);
const isPositiveNumber = (value) => typeof value === "number" &&
    Number.isFinite(value) &&
    value > 0;
const parseCoordinate = (value) => {
    if (!isObject(value))
        return null;
    const { latitude, longitude } = value;
    if (typeof latitude !== "number" ||
        !Number.isFinite(latitude) ||
        latitude < -90 ||
        latitude > 90 ||
        typeof longitude !== "number" ||
        !Number.isFinite(longitude) ||
        longitude < -180 ||
        longitude > 180) {
        return null;
    }
    return { latitude, longitude };
};
const parseStep = (value) => {
    if (!isObject(value))
        return null;
    if (!isPositiveNumber(value.distanceMeters) ||
        !isPositiveNumber(value.durationSeconds)) {
        return null;
    }
    return {
        distanceMeters: value.distanceMeters,
        durationSeconds: value.durationSeconds,
    };
};
const validateFogRiskRequest = (body) => {
    if (!isObject(body)) {
        return {
            valid: false,
            error: "Request body must be an object.",
        };
    }
    if (Object.keys(body).some((key) => key !== "route") ||
        !isObject(body.route)) {
        return {
            valid: false,
            error: "A valid route object is required.",
        };
    }
    const route = body.route;
    const allowedKeys = [
        "coordinates",
        "totalDistanceMeters",
        "totalDurationSeconds",
        "steps",
        "departureTime",
    ];
    if (Object.keys(route).some((key) => !allowedKeys.includes(key))) {
        return {
            valid: false,
            error: "Route contains unsupported fields.",
        };
    }
    if (!Array.isArray(route.coordinates) ||
        route.coordinates.length < 2 ||
        route.coordinates.length > 5000) {
        return {
            valid: false,
            error: "Route must contain between 2 and 5000 coordinates.",
        };
    }
    const coordinates = route.coordinates.map(parseCoordinate);
    if (coordinates.some((coordinate) => coordinate === null)) {
        return {
            valid: false,
            error: "Route contains invalid coordinates.",
        };
    }
    if (!isPositiveNumber(route.totalDistanceMeters) ||
        !isPositiveNumber(route.totalDurationSeconds)) {
        return {
            valid: false,
            error: "Valid route distance and duration are required.",
        };
    }
    if (!Array.isArray(route.steps) ||
        route.steps.length === 0 ||
        route.steps.length > 5000) {
        return {
            valid: false,
            error: "Route must contain valid navigation steps.",
        };
    }
    const steps = route.steps.map(parseStep);
    if (steps.some((step) => step === null)) {
        return {
            valid: false,
            error: "Route contains invalid navigation steps.",
        };
    }
    if (typeof route.departureTime !== "string" ||
        !route.departureTime.trim()) {
        return {
            valid: false,
            error: "A valid departure time is required.",
        };
    }
    const departureTime = new Date(route.departureTime);
    if (!Number.isFinite(departureTime.getTime())) {
        return {
            valid: false,
            error: "Departure time must be a valid date.",
        };
    }
    return {
        valid: true,
        data: {
            route: {
                coordinates: coordinates,
                totalDistanceMeters: route.totalDistanceMeters,
                totalDurationSeconds: route.totalDurationSeconds,
                steps: steps,
                departureTime,
            },
        },
    };
};
exports.validateFogRiskRequest = validateFogRiskRequest;

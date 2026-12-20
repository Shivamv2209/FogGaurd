"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getDrivingRoute = getDrivingRoute;
const polyline_codec_1 = require("@googlemaps/polyline-codec");
const secretsManager_services_js_1 = require("./secretsManager.services.js");
const GOOGLE_ROUTES_URL = "https://routes.googleapis.com/directions/v2:computeRoutes";
const REQUEST_TIMEOUT_MS = 8000;
const isRecord = (value) => typeof value === "object" && value !== null;
function validateCoordinate(coordinate, label) {
    if (!Number.isFinite(coordinate.latitude) ||
        !Number.isFinite(coordinate.longitude) ||
        coordinate.latitude < -90 ||
        coordinate.latitude > 90 ||
        coordinate.longitude < -180 ||
        coordinate.longitude > 180) {
        throw new Error(`Invalid ${label} coordinates`);
    }
}
function parseDuration(value) {
    if (typeof value !== "string")
        return 0;
    const match = value.match(/^(\d+(?:\.\d+)?)s$/);
    if (!match)
        return 0;
    const seconds = Number(match[1]);
    return Number.isFinite(seconds) && seconds > 0
        ? seconds
        : 0;
}
function parseGoogleResponse(value) {
    if (!isRecord(value) || !Array.isArray(value.routes)) {
        throw new Error("Invalid Google Routes API response");
    }
    return value;
}
async function getDrivingRoute(input) {
    validateCoordinate(input.origin, "origin");
    validateCoordinate(input.destination, "destination");
    if (!(input.departureTime instanceof Date) ||
        !Number.isFinite(input.departureTime.getTime())) {
        throw new Error("Invalid departure time");
    }
    const apiKey = await (0, secretsManager_services_js_1.getGoogleApiKey)("routes");
    const requestBody = {
        origin: {
            location: {
                latLng: {
                    latitude: input.origin.latitude,
                    longitude: input.origin.longitude,
                },
            },
        },
        destination: {
            location: {
                latLng: {
                    latitude: input.destination.latitude,
                    longitude: input.destination.longitude,
                },
            },
        },
        travelMode: "DRIVE",
        routingPreference: "TRAFFIC_AWARE",
        departureTime: input.departureTime.toISOString(),
        computeAlternativeRoutes: false,
        polylineQuality: "HIGH_QUALITY",
        polylineEncoding: "ENCODED_POLYLINE",
    };
    const response = await fetch(GOOGLE_ROUTES_URL, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "X-Goog-Api-Key": apiKey,
            "X-Goog-FieldMask": [
                "routes.distanceMeters",
                "routes.duration",
                "routes.polyline.encodedPolyline",
                "routes.legs.steps.distanceMeters",
                "routes.legs.steps.staticDuration",
            ].join(","),
        },
        body: JSON.stringify(requestBody),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) {
        const errorBody = await response.text();
        console.error("Google Routes API error:", {
            status: response.status,
            body: errorBody,
        });
        throw new Error(`Google Routes API request failed with status ${response.status}`);
    }
    const rawResponse = await response.json();
    const result = parseGoogleResponse(rawResponse);
    const route = result.routes?.[0];
    if (!route) {
        throw new Error("Google Routes API returned no route");
    }
    const totalDistanceMeters = route.distanceMeters;
    const totalDurationSeconds = parseDuration(route.duration);
    const encodedPolyline = route.polyline?.encodedPolyline;
    if (!Number.isFinite(totalDistanceMeters) ||
        !totalDistanceMeters ||
        totalDistanceMeters <= 0) {
        throw new Error("Google Routes API returned invalid route distance");
    }
    if (totalDurationSeconds <= 0) {
        throw new Error("Google Routes API returned invalid route duration");
    }
    if (!encodedPolyline) {
        throw new Error("Google Routes API returned no route geometry");
    }
    const decodedCoordinates = (0, polyline_codec_1.decode)(encodedPolyline, 5);
    const coordinates = decodedCoordinates.map(([latitude, longitude]) => ({
        latitude,
        longitude,
    }));
    if (coordinates.length < 2) {
        throw new Error("Google Routes API returned insufficient route geometry");
    }
    const rawSteps = (route.legs ?? []).flatMap((leg) => leg.steps ?? []);
    const steps = rawSteps
        .filter((step) => Number.isFinite(step.distanceMeters) &&
        (step.distanceMeters ?? 0) > 0)
        .map((step) => ({
        distanceMeters: step.distanceMeters,
        durationSeconds: parseDuration(step.staticDuration ?? step.duration),
    }));
    if (steps.length === 0) {
        throw new Error("Google Routes API returned no usable route steps");
    }
    return {
        coordinates,
        totalDistanceMeters,
        totalDurationSeconds,
        steps,
        departureTime: input.departureTime,
    };
}

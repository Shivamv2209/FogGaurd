"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.autocompletePlaces = autocompletePlaces;
exports.getPlaceDetails = getPlaceDetails;
const secretsManager_services_js_1 = require("./secretsManager.services.js");
const PLACES_AUTOCOMPLETE_URL = "https://places.googleapis.com/v1/places:autocomplete";
const PLACES_DETAILS_URL = "https://places.googleapis.com/v1/places";
const REQUEST_TIMEOUT_MS = 8000;
function validateSessionToken(sessionToken) {
    if (typeof sessionToken !== "string" ||
        sessionToken.length < 16 ||
        sessionToken.length > 256) {
        throw new Error("Invalid session token");
    }
}
async function autocompletePlaces(input, sessionToken) {
    const query = input.trim();
    if (query.length < 2 || query.length > 200) {
        throw new Error("Search input must contain 2 to 200 characters");
    }
    validateSessionToken(sessionToken);
    const apiKey = await (0, secretsManager_services_js_1.getGoogleApiKey)("places");
    const response = await fetch(PLACES_AUTOCOMPLETE_URL, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "X-Goog-Api-Key": apiKey,
            "X-Goog-FieldMask": [
                "suggestions.placePrediction.placeId",
                "suggestions.placePrediction.text.text",
                "suggestions.placePrediction.structuredFormat.mainText.text",
                "suggestions.placePrediction.structuredFormat.secondaryText.text",
            ].join(","),
        },
        body: JSON.stringify({
            input: query,
            sessionToken,
            includedRegionCodes: ["in"],
            languageCode: "en",
        }),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) {
        const errorBody = await response.text();
        console.error("Google Places Autocomplete error:", {
            status: response.status,
            body: errorBody,
        });
        throw new Error("Google Places Autocomplete request failed");
    }
    const result = (await response.json());
    return (result.suggestions ?? [])
        .filter((item) => item.placePrediction?.placeId)
        .map((item) => {
        const prediction = item.placePrediction;
        return {
            placeId: prediction.placeId,
            mainText: prediction.structuredFormat?.mainText?.text ??
                prediction.text?.text ??
                "",
            secondaryText: prediction.structuredFormat?.secondaryText?.text ?? "",
            fullText: prediction.text?.text ?? "",
        };
    });
}
async function getPlaceDetails(placeId, sessionToken) {
    if (typeof placeId !== "string" ||
        !placeId.trim() ||
        placeId.length > 512) {
        throw new Error("Invalid place ID");
    }
    validateSessionToken(sessionToken);
    const apiKey = await (0, secretsManager_services_js_1.getGoogleApiKey)("places");
    const url = new URL(`${PLACES_DETAILS_URL}/${encodeURIComponent(placeId)}`);
    url.searchParams.set("sessionToken", sessionToken);
    const response = await fetch(url, {
        method: "GET",
        headers: {
            "X-Goog-Api-Key": apiKey,
            "X-Goog-FieldMask": "id,displayName,formattedAddress,location",
        },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) {
        const errorBody = await response.text();
        console.error("Google Places Details error:", {
            status: response.status,
            body: errorBody,
        });
        throw new Error("Google Places Details request failed");
    }
    const result = (await response.json());
    const latitude = result.location?.latitude;
    const longitude = result.location?.longitude;
    if (!result.id ||
        !Number.isFinite(latitude) ||
        !Number.isFinite(longitude)) {
        throw new Error("Google Places returned invalid place details");
    }
    return {
        placeId: result.id,
        name: result.displayName?.text ?? "",
        address: result.formattedAddress ?? "",
        location: {
            latitude: latitude,
            longitude: longitude,
        },
    };
}

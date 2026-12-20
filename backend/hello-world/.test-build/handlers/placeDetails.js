"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.handler = exports.createPlaceDetailsHandler = void 0;
const googlePlaces_services_js_1 = require("../services/googlePlaces.services.js");
const response = (statusCode, data) => ({
    statusCode,
    headers: {
        "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
});
const parseBody = (body) => {
    if (!body)
        return null;
    try {
        return JSON.parse(body);
    }
    catch {
        return null;
    }
};
const createPlaceDetailsHandler = (dependencies = { getPlaceDetails: googlePlaces_services_js_1.getPlaceDetails }) => {
    return async (event) => {
        if (event.httpMethod !== "POST" ||
            event.resource !== "/places/details") {
            return response(404, { message: "Endpoint not found." });
        }
        const body = parseBody(event.body);
        if (typeof body !== "object" ||
            body === null ||
            typeof body.placeId !== "string" ||
            typeof body.sessionToken !== "string") {
            return response(400, {
                message: "Place ID and session token are required.",
            });
        }
        const { placeId, sessionToken } = body;
        try {
            const place = await dependencies.getPlaceDetails(placeId, sessionToken);
            return response(200, {
                message: "Place details retrieved.",
                data: { place },
            });
        }
        catch (error) {
            console.error("Place details error:", error);
            return response(502, {
                message: "Selected destination could not be retrieved.",
            });
        }
    };
};
exports.createPlaceDetailsHandler = createPlaceDetailsHandler;
exports.handler = (0, exports.createPlaceDetailsHandler)();

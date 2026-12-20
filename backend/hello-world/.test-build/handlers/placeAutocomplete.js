"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.handler = exports.createPlaceAutocompleteHandler = void 0;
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
const createPlaceAutocompleteHandler = (dependencies = { autocompletePlaces: googlePlaces_services_js_1.autocompletePlaces }) => {
    return async (event) => {
        if (event.httpMethod !== "POST" ||
            event.resource !== "/places/autocomplete") {
            return response(404, { message: "Endpoint not found." });
        }
        const body = parseBody(event.body);
        if (typeof body !== "object" ||
            body === null ||
            typeof body.input !== "string" ||
            typeof body.sessionToken !== "string") {
            return response(400, {
                message: "Search input and session token are required.",
            });
        }
        const { input, sessionToken } = body;
        if (input.trim().length < 2 || input.trim().length > 200) {
            return response(400, {
                message: "Search input must contain 2 to 200 characters.",
            });
        }
        try {
            const suggestions = await dependencies.autocompletePlaces(input, sessionToken);
            return response(200, {
                message: "Place suggestions retrieved.",
                data: { suggestions },
            });
        }
        catch (error) {
            console.error("Place autocomplete error:", error);
            return response(502, {
                message: "Destination search could not be completed.",
            });
        }
    };
};
exports.createPlaceAutocompleteHandler = createPlaceAutocompleteHandler;
exports.handler = (0, exports.createPlaceAutocompleteHandler)();

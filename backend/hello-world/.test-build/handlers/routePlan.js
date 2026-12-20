"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.handler = exports.createRoutePlanHandler = void 0;
const googleRoutes_validator_js_1 = require("../validators/googleRoutes.validator.js");
const googleRoutes_services_js_1 = require("../services/googleRoutes.services.js");
const fogRiskPipeline_services_js_1 = require("../services/fogRiskPipeline.services.js");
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
const createRoutePlanHandler = (dependencies = {
    getDrivingRoute: googleRoutes_services_js_1.getDrivingRoute,
    analyzeRouteFogRisk: fogRiskPipeline_services_js_1.analyzeRouteFogRisk,
}) => {
    return async (event) => {
        if (event.httpMethod !== "POST" ||
            event.resource !== "/routes/plan") {
            return response(404, { message: "Endpoint not found." });
        }
        const validation = (0, googleRoutes_validator_js_1.validateGoogleRoutesRequest)(parseBody(event.body));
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
        }
        catch (error) {
            console.error("Route planning error:", error);
            return response(502, {
                message: "Journey route or fog analysis could not be completed.",
            });
        }
    };
};
exports.createRoutePlanHandler = createRoutePlanHandler;
exports.handler = (0, exports.createRoutePlanHandler)();

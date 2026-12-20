"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.handler = void 0;
const fogRisk_validator_1 = require("../validators/fogRisk.validator");
const fogRiskPipeline_services_1 = require("../services/fogRiskPipeline.services");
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
const handler = async (event) => {
    if (event.httpMethod !== "POST" ||
        event.resource !== "/fog-risk/analyze") {
        return response(404, {
            message: "Endpoint not found.",
        });
    }
    const body = parseBody(event.body);
    const validation = (0, fogRisk_validator_1.validateFogRiskRequest)(body);
    if (!validation.valid) {
        return response(400, {
            message: validation.error,
        });
    }
    try {
        const result = await (0, fogRiskPipeline_services_1.analyzeRouteFogRisk)(validation.data);
        return response(200, {
            message: "Fog risk analysis completed.",
            data: result,
        });
    }
    catch (error) {
        console.error("Fog risk analysis error:", error);
        return response(502, {
            message: "Fog risk analysis could not be completed.",
        });
    }
};
exports.handler = handler;

"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.VISIBILITY_THRESHOLDS = void 0;
exports.assessFogRisk = assessFogRisk;
exports.VISIBILITY_THRESHOLDS = {
    severe: 100,
    high: 200,
    moderate: 500,
};
function assessFogRisk(visibilityMeters) {
    if (visibilityMeters === null ||
        !Number.isFinite(visibilityMeters) ||
        visibilityMeters < 0) {
        return {
            visibilityMeters: null,
            riskLevel: "unknown",
            description: "Visibility data is unavailable or invalid.",
        };
    }
    if (visibilityMeters < exports.VISIBILITY_THRESHOLDS.severe) {
        return {
            visibilityMeters,
            riskLevel: "severe",
            description: "Extremely poor visibility. Very high fog risk.",
        };
    }
    if (visibilityMeters < exports.VISIBILITY_THRESHOLDS.high) {
        return {
            visibilityMeters,
            riskLevel: "high",
            description: "Poor visibility. High fog risk.",
        };
    }
    if (visibilityMeters < exports.VISIBILITY_THRESHOLDS.moderate) {
        return {
            visibilityMeters,
            riskLevel: "moderate",
            description: "Reduced visibility. Moderate fog risk.",
        };
    }
    return {
        visibilityMeters,
        riskLevel: "low",
        description: "Relatively better visibility. Lower forecast fog risk.",
    };
}

export type FogRiskLevel =
  | "severe"
  | "high"
  | "moderate"
  | "low"
  | "unknown";

export interface FogRiskAssessment {
  visibilityMeters: number | null;
  riskLevel: FogRiskLevel;
  description: string;
}

export const VISIBILITY_THRESHOLDS = {
  severe: 100,
  high: 200,
  moderate: 500,
} as const;

export function assessFogRisk(
  visibilityMeters: number | null,
): FogRiskAssessment {
  if (
    visibilityMeters === null ||
    !Number.isFinite(visibilityMeters) ||
    visibilityMeters < 0
  ) {
    return {
      visibilityMeters: null,
      riskLevel: "unknown",
      description: "Visibility data is unavailable or invalid.",
    };
  }

  if (visibilityMeters < VISIBILITY_THRESHOLDS.severe) {
    return {
      visibilityMeters,
      riskLevel: "severe",
      description: "Extremely poor visibility. Very high fog risk.",
    };
  }

  if (visibilityMeters < VISIBILITY_THRESHOLDS.high) {
    return {
      visibilityMeters,
      riskLevel: "high",
      description: "Poor visibility. High fog risk.",
    };
  }

  if (visibilityMeters < VISIBILITY_THRESHOLDS.moderate) {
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

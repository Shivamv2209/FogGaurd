import type { RouteSamplePoint } from "../types/fogRisk.js";
import type {
  FogRiskAssessment,
  FogRiskLevel,
} from "./fogRisk.services.js";

export type RiskConfidence =
  | "complete"
  | "partial"
  | "unknown";

export interface SampleFogRiskAssessment {
  sampleIndex: number;
  assessment: FogRiskAssessment;
}

export interface RouteRiskSegment {
  segmentIndex: number;
  startSampleIndex: number;
  endSampleIndex: number;
  startDistanceMeters: number;
  endDistanceMeters: number;
  riskLevel: FogRiskLevel;
  minVisibilityMeters: number | null;
  assessedSampleCount: number;
  totalSampleCount: number;
  confidence: RiskConfidence;
}

const RISK_PRIORITY: Record<FogRiskLevel, number> = {
  unknown: -1,
  low: 0,
  moderate: 1,
  high: 2,
  severe: 3,
};

export function aggregateRouteSegmentRisks(
  samples: RouteSamplePoint[],
  assessments: SampleFogRiskAssessment[],
): RouteRiskSegment[] {
  if (samples.length !== assessments.length) {
    throw new Error(
      "Route sample and risk assessment counts do not match",
    );
  }

  if (samples.length < 2) {
    throw new Error(
      "At least two route samples are required",
    );
  }

  for (let i = 0; i < samples.length; i++) {
    if (samples[i].sampleIndex !== assessments[i].sampleIndex) {
      throw new Error(
        `Risk assessment index mismatch at position ${i}`,
      );
    }

    if (
      i > 0 &&
      samples[i].distanceAlongRouteMeters <=
        samples[i - 1].distanceAlongRouteMeters
    ) {
      throw new Error(
        "Route sample distances must be strictly increasing",
      );
    }
  }

  const segments: RouteRiskSegment[] = [];

  for (let i = 0; i < samples.length - 1; i++) {
    const first = assessments[i].assessment;
    const second = assessments[i + 1].assessment;

    const knownAssessments = [first, second].filter(
      (assessment) => assessment.riskLevel !== "unknown",
    );

    let highestRisk: FogRiskLevel = "unknown";

    for (const assessment of knownAssessments) {
      if (
        RISK_PRIORITY[assessment.riskLevel] >
        RISK_PRIORITY[highestRisk]
      ) {
        highestRisk = assessment.riskLevel;
      }
    }

    const knownVisibilities = knownAssessments
      .map((assessment) => assessment.visibilityMeters)
      .filter(
        (visibility): visibility is number =>
          visibility !== null &&
          Number.isFinite(visibility) &&
          visibility >= 0,
      );

    const confidence: RiskConfidence =
      knownAssessments.length === 2
        ? "complete"
        : knownAssessments.length === 1
          ? "partial"
          : "unknown";

    segments.push({
      segmentIndex: i,
      startSampleIndex: samples[i].sampleIndex,
      endSampleIndex: samples[i + 1].sampleIndex,
      startDistanceMeters:
        samples[i].distanceAlongRouteMeters,
      endDistanceMeters:
        samples[i + 1].distanceAlongRouteMeters,
      riskLevel: highestRisk,
      minVisibilityMeters:
        knownVisibilities.length > 0
          ? Math.min(...knownVisibilities)
          : null,
      assessedSampleCount: knownAssessments.length,
      totalSampleCount: 2,
      confidence,
    });
  }

  return segments;
}

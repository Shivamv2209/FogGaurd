import test from "node:test";
import assert from "node:assert/strict";

import {
  aggregateRouteSegmentRisks,
} from "../../.test-build/services/routeRiskAggregation.services.js";

function createSamples(count) {
  return Array.from({ length: count }, (_, index) => ({
    sampleIndex: index,
    coordinate: {
      latitude: 25.6 + index * 0.01,
      longitude: 85.1 + index * 0.01,
    },
    distanceAlongRouteMeters: index * 5000,
    arrivalTime: new Date("2026-12-20T10:00:00+05:30"),
  }));
}

function assessment(sampleIndex, riskLevel, visibilityMeters) {
  return {
    sampleIndex,
    assessment: {
      riskLevel,
      visibilityMeters,
      description: "Test assessment",
    },
  };
}

test("creates one segment for every adjacent sample pair", () => {
  const result = aggregateRouteSegmentRisks(
    createSamples(4),
    [
      assessment(0, "low", 1500),
      assessment(1, "moderate", 400),
      assessment(2, "severe", 70),
      assessment(3, "low", 2000),
    ],
  );

  assert.equal(result.length, 3);
});

test("uses the highest risk between adjacent samples", () => {
  const result = aggregateRouteSegmentRisks(
    createSamples(2),
    [
      assessment(0, "low", 1500),
      assessment(1, "severe", 70),
    ],
  );

  assert.equal(result[0].riskLevel, "severe");
});

test("does not average away a localized severe risk", () => {
  const result = aggregateRouteSegmentRisks(
    createSamples(2),
    [
      assessment(0, "low", 5000),
      assessment(1, "severe", 40),
    ],
  );

  assert.equal(result[0].riskLevel, "severe");
  assert.equal(result[0].minVisibilityMeters, 40);
});

test("returns unknown when both samples are unknown", () => {
  const result = aggregateRouteSegmentRisks(
    createSamples(2),
    [
      assessment(0, "unknown", null),
      assessment(1, "unknown", null),
    ],
  );

  assert.equal(result[0].riskLevel, "unknown");
  assert.equal(result[0].confidence, "unknown");
  assert.equal(result[0].minVisibilityMeters, null);
});

test("marks confidence partial when one sample is unknown", () => {
  const result = aggregateRouteSegmentRisks(
    createSamples(2),
    [
      assessment(0, "high", 150),
      assessment(1, "unknown", null),
    ],
  );

  assert.equal(result[0].riskLevel, "high");
  assert.equal(result[0].confidence, "partial");
  assert.equal(result[0].assessedSampleCount, 1);
});

test("marks confidence complete when both samples are assessed", () => {
  const result = aggregateRouteSegmentRisks(
    createSamples(2),
    [
      assessment(0, "moderate", 300),
      assessment(1, "high", 150),
    ],
  );

  assert.equal(result[0].confidence, "complete");
  assert.equal(result[0].assessedSampleCount, 2);
});

test("records the minimum visibility without averaging", () => {
  const result = aggregateRouteSegmentRisks(
    createSamples(2),
    [
      assessment(0, "moderate", 300),
      assessment(1, "high", 150),
    ],
  );

  assert.equal(result[0].minVisibilityMeters, 150);
});

test("preserves route distances and sample indexes", () => {
  const result = aggregateRouteSegmentRisks(
    createSamples(2),
    [
      assessment(0, "low", 1500),
      assessment(1, "low", 1200),
    ],
  );

  assert.equal(result[0].startSampleIndex, 0);
  assert.equal(result[0].endSampleIndex, 1);
  assert.equal(result[0].startDistanceMeters, 0);
  assert.equal(result[0].endDistanceMeters, 5000);
});

test("throws when sample and assessment counts differ", () => {
  assert.throws(
    () => aggregateRouteSegmentRisks(
      createSamples(2),
      [assessment(0, "low", 1500)],
    ),
    /counts do not match/,
  );
});

test("throws when fewer than two samples are provided", () => {
  assert.throws(
    () => aggregateRouteSegmentRisks(
      createSamples(1),
      [assessment(0, "low", 1500)],
    ),
    /At least two route samples/,
  );
});

test("throws when assessment indexes do not match", () => {
  const assessments = [
    assessment(10, "low", 1500),
    assessment(1, "low", 1200),
  ];

  assert.throws(
    () => aggregateRouteSegmentRisks(
      createSamples(2),
      assessments,
    ),
    /index mismatch/,
  );
});

test("throws when route sample distances are not increasing", () => {
  const samples = createSamples(2);
  samples[1].distanceAlongRouteMeters = 0;

  assert.throws(
    () => aggregateRouteSegmentRisks(
      samples,
      [
        assessment(0, "low", 1500),
        assessment(1, "low", 1200),
      ],
    ),
    /strictly increasing/,
  );
});

import test from "node:test";
import assert from "node:assert/strict";

import {
  assessFogRisk,
} from "../../.test-build/services/fogRisk.services.js";

test("classifies visibility below 50m as severe", () => {
  assert.equal(assessFogRisk(49).riskLevel, "severe");
});

test("classifies visibility at 50m as severe", () => {
  assert.equal(assessFogRisk(50).riskLevel, "severe");
});

test("classifies visibility at 99m as severe", () => {
  assert.equal(assessFogRisk(99).riskLevel, "severe");
});

test("classifies visibility at 100m as high", () => {
  assert.equal(assessFogRisk(100).riskLevel, "high");
});

test("classifies visibility at 199m as high", () => {
  assert.equal(assessFogRisk(199).riskLevel, "high");
});

test("classifies visibility at 200m as moderate", () => {
  assert.equal(assessFogRisk(200).riskLevel, "moderate");
});

test("classifies visibility at 499m as moderate", () => {
  assert.equal(assessFogRisk(499).riskLevel, "moderate");
});

test("classifies visibility at 500m as low", () => {
  assert.equal(assessFogRisk(500).riskLevel, "low");
});

test("classifies visibility above 1000m as low", () => {
  assert.equal(assessFogRisk(1500).riskLevel, "low");
});

test("classifies missing visibility as unknown", () => {
  assert.equal(assessFogRisk(null).riskLevel, "unknown");
});

test("classifies negative visibility as unknown", () => {
  assert.equal(assessFogRisk(-10).riskLevel, "unknown");
});

test("classifies NaN visibility as unknown", () => {
  assert.equal(assessFogRisk(NaN).riskLevel, "unknown");
});

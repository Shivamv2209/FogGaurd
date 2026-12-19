import type {
  RouteInput,
  RouteSegmentationResult,
} from "../types/fogRisk.js";

import type {
  WeatherForecastResult,
  WeatherAtArrival,
} from "../types/weather.js";

import { segmentRoute } from "./routeSegmentation.services.js";
import { fetchWeatherForecast } from "./weatherForecast.services.js";
import { matchWeatherToRouteSamples } from "./weatherMatching.services.js";
import { assessFogRisk } from "./fogRisk.services.js";

import {
  aggregateRouteSegmentRisks,
  type RouteRiskSegment,
  type SampleFogRiskAssessment,
} from "./routeRiskAggregation.services.js";

export interface FogRiskPipelineInput {
  route: RouteInput;
}

export interface FogRiskPipelineResult {
  route: RouteSegmentationResult;
  weatherForecast: WeatherForecastResult;
  weatherAtArrival: WeatherAtArrival[];
  sampleAssessments: SampleFogRiskAssessment[];
  segments: RouteRiskSegment[];
}

export async function analyzeRouteFogRisk(
  input: FogRiskPipelineInput,
): Promise<FogRiskPipelineResult> {
  // Step 1: Divide the route into sampling points and calculate ETAs.
  const route = segmentRoute(input.route);

  // Step 2: Fetch weather forecasts for all route sampling points.
  const weatherForecast = await fetchWeatherForecast(route.samples);

  // Step 3: Match each forecast to its corresponding sample arrival time.
  const weatherAtArrival = matchWeatherToRouteSamples(
    route.samples,
    weatherForecast.locations,
  );

  // Step 4: Classify visibility at every sampling point.
  const sampleAssessments: SampleFogRiskAssessment[] =
    weatherAtArrival.map((weather) => ({
      sampleIndex: weather.sampleIndex,
      assessment: assessFogRisk(weather.visibility),
    }));

  // Step 5: Aggregate adjacent sampling points into route segments.
  const segments = aggregateRouteSegmentRisks(
    route.samples,
    sampleAssessments,
  );

  return {
    route,
    weatherForecast,
    weatherAtArrival,
    sampleAssessments,
    segments,
  };
}

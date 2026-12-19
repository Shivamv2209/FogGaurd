"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.analyzeRouteFogRisk = analyzeRouteFogRisk;
const routeSegmentation_services_js_1 = require("./routeSegmentation.services.js");
const weatherForecast_services_js_1 = require("./weatherForecast.services.js");
const weatherMatching_services_js_1 = require("./weatherMatching.services.js");
const fogRisk_services_js_1 = require("./fogRisk.services.js");
const routeRiskAggregation_services_js_1 = require("./routeRiskAggregation.services.js");
async function analyzeRouteFogRisk(input) {
    // Step 1: Divide the route into sampling points and calculate ETAs.
    const route = (0, routeSegmentation_services_js_1.segmentRoute)(input.route);
    // Step 2: Fetch weather forecasts for all route sampling points.
    const weatherForecast = await (0, weatherForecast_services_js_1.fetchWeatherForecast)(route.samples);
    // Step 3: Match each forecast to its corresponding sample arrival time.
    const weatherAtArrival = (0, weatherMatching_services_js_1.matchWeatherToRouteSamples)(route.samples, weatherForecast.locations);
    // Step 4: Classify visibility at every sampling point.
    const sampleAssessments = weatherAtArrival.map((weather) => ({
        sampleIndex: weather.sampleIndex,
        assessment: (0, fogRisk_services_js_1.assessFogRisk)(weather.visibility),
    }));
    // Step 5: Aggregate adjacent sampling points into route segments.
    const segments = (0, routeRiskAggregation_services_js_1.aggregateRouteSegmentRisks)(route.samples, sampleAssessments);
    return {
        route,
        weatherForecast,
        weatherAtArrival,
        sampleAssessments,
        segments,
    };
}

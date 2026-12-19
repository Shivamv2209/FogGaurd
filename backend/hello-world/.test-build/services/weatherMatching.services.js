"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.matchWeatherToRouteSamples = matchWeatherToRouteSamples;
const MAX_FORECAST_TIME_DIFFERENCE_MS = 30 * 60 * 1000;
function parseIndiaTime(value) {
    // Open-Meteo returns local wall-clock timestamps for Asia/Kolkata.
    return new Date(`${value}+05:30`);
}
function matchWeatherToRouteSamples(samples, forecasts) {
    if (samples.length !== forecasts.length) {
        throw new Error("Route sample count and weather forecast count do not match");
    }
    return samples.map((sample, index) => {
        const forecast = forecasts[index];
        if (forecast.sampleIndex !== sample.sampleIndex) {
            throw new Error(`Forecast index mismatch at position ${index}`);
        }
        const arrivalTimestamp = sample.arrivalTime.getTime();
        if (!Number.isFinite(arrivalTimestamp)) {
            throw new Error(`Invalid arrival time for sample ${sample.sampleIndex}`);
        }
        let closestIndex = -1;
        let smallestDifference = Infinity;
        forecast.hourly.time.forEach((time, hourIndex) => {
            const forecastTime = parseIndiaTime(time);
            const timestamp = forecastTime.getTime();
            if (!Number.isFinite(timestamp))
                return;
            const difference = Math.abs(timestamp - arrivalTimestamp);
            if (difference < smallestDifference) {
                smallestDifference = difference;
                closestIndex = hourIndex;
            }
        });
        const isAvailable = closestIndex !== -1 &&
            smallestDifference <= MAX_FORECAST_TIME_DIFFERENCE_MS;
        if (!isAvailable) {
            return {
                sampleIndex: sample.sampleIndex,
                coordinate: sample.coordinate,
                arrivalTime: sample.arrivalTime,
                forecastTime: null,
                visibility: null,
                relativeHumidity: null,
                temperature: null,
                dewPoint: null,
                status: "missing",
            };
        }
        return {
            sampleIndex: sample.sampleIndex,
            coordinate: sample.coordinate,
            arrivalTime: sample.arrivalTime,
            forecastTime: parseIndiaTime(forecast.hourly.time[closestIndex]),
            visibility: forecast.hourly.visibility[closestIndex],
            relativeHumidity: forecast.hourly.relativeHumidity[closestIndex],
            temperature: forecast.hourly.temperature[closestIndex],
            dewPoint: forecast.hourly.dewPoint[closestIndex],
            status: "available",
        };
    });
}

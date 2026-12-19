import {
  RouteSamplePoint,
} from "../types/fogRisk";

import {
  HourlyWeatherData,
  LocationWeatherForecast,
  WeatherForecastResult,
} from "../types/weather";

const OPEN_METEO_URL =
  "https://api.open-meteo.com/v1/forecast";

const TIMEZONE = "Asia/Kolkata";
const REQUEST_TIMEOUT_MS = 15_000;

interface OpenMeteoLocationResponse {
  timezone: string;
  hourly: {
    time: string[];
    visibility: Array<number | null>;
    relative_humidity_2m: Array<number | null>;
    temperature_2m: Array<number | null>;
    dew_point_2m: Array<number | null>;
  };
}

function isRecord(
  value: unknown,
): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

function parseNumberArray(
  value: unknown,
  expectedLength: number,
  fieldName: string,
): Array<number | null> {
  if (!Array.isArray(value) || value.length !== expectedLength) {
    throw new Error(`Invalid Open-Meteo field: ${fieldName}`);
  }

  return value.map((item) => {
    if (item === null) return null;

    if (typeof item !== "number" || !Number.isFinite(item)) {
      throw new Error(`Invalid value in Open-Meteo field: ${fieldName}`);
    }

    return item;
  });
}

function parseLocationResponse(
  value: unknown,
): OpenMeteoLocationResponse {
  if (!isRecord(value) || !isRecord(value.hourly)) {
    throw new Error("Invalid Open-Meteo response structure");
  }

  const hourly = value.hourly;

  if (
    typeof value.timezone !== "string" ||
    !Array.isArray(hourly.time) ||
    !hourly.time.every((item) => typeof item === "string")
  ) {
    throw new Error("Invalid Open-Meteo hourly forecast");
  }

  const time = hourly.time as string[];
  const expectedLength = time.length;

  if (expectedLength === 0) {
    throw new Error("Open-Meteo returned no hourly forecast data");
  }

  return {
    timezone: value.timezone,
    hourly: {
      time,
      visibility: parseNumberArray(
        hourly.visibility,
        expectedLength,
        "visibility",
      ),
      relative_humidity_2m: parseNumberArray(
        hourly.relative_humidity_2m,
        expectedLength,
        "relative_humidity_2m",
      ),
      temperature_2m: parseNumberArray(
        hourly.temperature_2m,
        expectedLength,
        "temperature_2m",
      ),
      dew_point_2m: parseNumberArray(
        hourly.dew_point_2m,
        expectedLength,
        "dew_point_2m",
      ),
    },
  };
}

function normalizeHourlyData(
  hourly: OpenMeteoLocationResponse["hourly"],
): HourlyWeatherData {
  return {
    time: hourly.time,
    visibility: hourly.visibility,
    relativeHumidity: hourly.relative_humidity_2m,
    temperature: hourly.temperature_2m,
    dewPoint: hourly.dew_point_2m,
  };
}

export async function fetchWeatherForecast(
  samples: RouteSamplePoint[],
): Promise<WeatherForecastResult> {
  if (samples.length === 0) {
    throw new Error("At least one route sample is required");
  }

  const latitudes: string[] = [];
  const longitudes: string[] = [];

  for (const sample of samples) {
    const { latitude, longitude } = sample.coordinate;

    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      throw new Error("Invalid route sample coordinate");
    }

    latitudes.push(String(latitude));
    longitudes.push(String(longitude));
  }

  const params = new URLSearchParams({
    latitude: latitudes.join(","),
    longitude: longitudes.join(","),
    hourly:
      "visibility,relative_humidity_2m,temperature_2m,dew_point_2m",
    timezone: TIMEZONE,
  });

  const url = `${OPEN_METEO_URL}?${params.toString()}`;

  const response = await fetch(url, {
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new Error(
      `Open-Meteo request failed with status ${response.status}`,
    );
  }

  const responseBody: unknown = await response.json();

  const rawLocations = Array.isArray(responseBody)
    ? responseBody
    : [responseBody];

  if (rawLocations.length !== samples.length) {
    throw new Error(
      "Open-Meteo response count does not match route sample count",
    );
  }

  const parsedLocations = rawLocations.map(parseLocationResponse);

  const locations: LocationWeatherForecast[] =
    parsedLocations.map((location, index) => ({
      sampleIndex: samples[index].sampleIndex,
      coordinate: samples[index].coordinate,
      hourly: normalizeHourlyData(location.hourly),
    }));

  return {
    provider: "open-meteo",
    timezone: parsedLocations[0].timezone,
    fetchedAt: new Date(),
    locations,
  };
}

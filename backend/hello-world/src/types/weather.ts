export interface WeatherCoordinate {
  latitude: number;
  longitude: number;
}

export interface HourlyWeatherData {
  time: string[];
  visibility: Array<number | null>;
  relativeHumidity: Array<number | null>;
  temperature: Array<number | null>;
  dewPoint: Array<number | null>;
}

export interface LocationWeatherForecast {
  sampleIndex: number;
  coordinate: WeatherCoordinate;
  hourly: HourlyWeatherData;
}

export interface WeatherForecastResult {
  provider: "open-meteo";
  timezone: string;
  fetchedAt: Date;
  locations: LocationWeatherForecast[];
}

export type WeatherForecastStatus =
  | "available"
  | "unavailable"
  | "stale"
  | "missing";

export interface WeatherAtArrival {
  sampleIndex: number;
  coordinate: WeatherCoordinate;
  arrivalTime: Date;
  forecastTime: Date | null;
  visibility: number | null;
  relativeHumidity: number | null;
  temperature: number | null;
  dewPoint: number | null;
  status: "available" | "missing";
}
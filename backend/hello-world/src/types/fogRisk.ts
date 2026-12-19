export interface RouteCoordinate {
  latitude: number;
  longitude: number;
}

export interface RouteStep {
  distanceMeters: number;
  durationSeconds: number;
}

export interface RouteInput {
  coordinates: RouteCoordinate[];
  totalDistanceMeters: number;
  totalDurationSeconds: number;
  steps: RouteStep[];
  departureTime: Date;
}

export type EtaSource = "route_steps" | "proportional_fallback";

export interface RouteSamplePoint {
  sampleIndex: number;
  coordinate: RouteCoordinate;
  distanceAlongRouteMeters: number;
  arrivalTime: Date;
}

export interface RouteSegmentationResult {
  samples: RouteSamplePoint[];
  effectiveIntervalMeters: number;
  etaSource: EtaSource;
  totalDistanceMeters: number;
}

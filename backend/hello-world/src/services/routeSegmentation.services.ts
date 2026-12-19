import {
  RouteCoordinate,
  RouteInput,
  RouteSamplePoint,
  RouteSegmentationResult,
  EtaSource,
} from "../types/fogRisk";

const DEFAULT_INTERVAL_METERS = 5_000;
const MAX_SAMPLE_POINTS = 30;
const EARTH_RADIUS_METERS = 6_371_000;

interface GeometryPoint {
  coordinate: RouteCoordinate;
  cumulativeDistanceMeters: number;
}

function haversineDistance(
  a: RouteCoordinate,
  b: RouteCoordinate,
): number {
  const toRadians = (degrees: number) => (degrees * Math.PI) / 180;

  const lat1 = toRadians(a.latitude);
  const lat2 = toRadians(b.latitude);
  const deltaLat = toRadians(b.latitude - a.latitude);
  const deltaLon = toRadians(b.longitude - a.longitude);

  const h =
    Math.sin(deltaLat / 2) ** 2 +
    Math.cos(lat1) *
      Math.cos(lat2) *
      Math.sin(deltaLon / 2) ** 2;

  return (
    2 *
    EARTH_RADIUS_METERS *
    Math.atan2(Math.sqrt(h), Math.sqrt(1 - h))
  );
}

function buildGeometry(
  coordinates: RouteCoordinate[],
): GeometryPoint[] {
  const geometry: GeometryPoint[] = [];
  let cumulativeDistanceMeters = 0;

  coordinates.forEach((coordinate, index) => {
    if (index > 0) {
      cumulativeDistanceMeters += haversineDistance(
        coordinates[index - 1],
        coordinate,
      );
    }

    geometry.push({
      coordinate,
      cumulativeDistanceMeters,
    });
  });

  return geometry;
}

function interpolateCoordinate(
  geometry: GeometryPoint[],
  targetDistanceMeters: number,
  geometryDistanceMeters: number,
): RouteCoordinate {
  if (targetDistanceMeters <= 0) {
    return geometry[0].coordinate;
  }

  if (targetDistanceMeters >= geometryDistanceMeters) {
    return geometry[geometry.length - 1].coordinate;
  }

  let low = 0;
  let high = geometry.length - 1;

  while (low < high) {
    const mid = Math.floor((low + high) / 2);

    if (
      geometry[mid].cumulativeDistanceMeters <
      targetDistanceMeters
    ) {
      low = mid + 1;
    } else {
      high = mid;
    }
  }

  const end = geometry[low];
  const start = geometry[low - 1];

  const segmentDistance =
    end.cumulativeDistanceMeters -
    start.cumulativeDistanceMeters;

  if (segmentDistance === 0) {
    return end.coordinate;
  }

  const fraction =
    (targetDistanceMeters - start.cumulativeDistanceMeters) /
    segmentDistance;

  return {
    latitude:
      start.coordinate.latitude +
      fraction * (end.coordinate.latitude - start.coordinate.latitude),
    longitude:
      start.coordinate.longitude +
      fraction * (end.coordinate.longitude - start.coordinate.longitude),
  };
}

function canUseStepDurations(input: RouteInput): boolean {
  if (!input.steps.length) return false;

  const distanceSum = input.steps.reduce(
    (sum, step) => sum + step.distanceMeters,
    0,
  );

  const durationSum = input.steps.reduce(
    (sum, step) => sum + step.durationSeconds,
    0,
  );

  return (
    input.steps.every(
      (step) =>
        Number.isFinite(step.distanceMeters) &&
        step.distanceMeters > 0 &&
        Number.isFinite(step.durationSeconds) &&
        step.durationSeconds >= 0,
    ) &&
    Math.abs(distanceSum - input.totalDistanceMeters) <=
      Math.max(100, input.totalDistanceMeters * 0.05) &&
    Math.abs(durationSum - input.totalDurationSeconds) <=
      Math.max(60, input.totalDurationSeconds * 0.05)
  );
}

function calculateStepBasedArrivalTime(
  distanceAlongRouteMeters: number,
  input: RouteInput,
): Date {
  let remainingDistance = distanceAlongRouteMeters;
  let elapsedSeconds = 0;

  for (const step of input.steps) {
    if (remainingDistance >= step.distanceMeters) {
      elapsedSeconds += step.durationSeconds;
      remainingDistance -= step.distanceMeters;
    } else {
      const fraction = remainingDistance / step.distanceMeters;
      elapsedSeconds += step.durationSeconds * fraction;
      break;
    }
  }

  return new Date(
    input.departureTime.getTime() + elapsedSeconds * 1_000,
  );
}

function calculateFallbackArrivalTime(
  distanceAlongRouteMeters: number,
  input: RouteInput,
): Date {
  const fraction =
    distanceAlongRouteMeters / input.totalDistanceMeters;

  return new Date(
    input.departureTime.getTime() +
      fraction * input.totalDurationSeconds * 1_000,
  );
}

export function segmentRoute(
  input: RouteInput,
): RouteSegmentationResult {
  if (
    input.coordinates.length < 2 ||
    !Number.isFinite(input.totalDistanceMeters) ||
    input.totalDistanceMeters <= 0 ||
    !Number.isFinite(input.totalDurationSeconds) ||
    input.totalDurationSeconds < 0 ||
    Number.isNaN(input.departureTime.getTime())
  ) {
    throw new Error("Invalid route input");
  }

  for (const coordinate of input.coordinates) {
    if (
      !Number.isFinite(coordinate.latitude) ||
      !Number.isFinite(coordinate.longitude) ||
      coordinate.latitude < -90 ||
      coordinate.latitude > 90 ||
      coordinate.longitude < -180 ||
      coordinate.longitude > 180
    ) {
      throw new Error("Invalid route coordinate");
    }
  }

  const geometry = buildGeometry(input.coordinates);
  const geometryDistanceMeters =
    geometry[geometry.length - 1].cumulativeDistanceMeters;

  if (geometryDistanceMeters <= 0) {
    throw new Error("Route geometry has zero length");
  }

  const effectiveIntervalMeters = Math.max(
    DEFAULT_INTERVAL_METERS,
    input.totalDistanceMeters / (MAX_SAMPLE_POINTS - 1),
  );

  const distances: number[] = [0];

  for (
    let distance = effectiveIntervalMeters;
    distance < input.totalDistanceMeters;
    distance += effectiveIntervalMeters
  ) {
    distances.push(distance);
  }

  distances.push(input.totalDistanceMeters);

  const useStepDurations = canUseStepDurations(input);
  const etaSource: EtaSource = useStepDurations
    ? "route_steps"
    : "proportional_fallback";

  const samples: RouteSamplePoint[] = distances.map(
    (distanceAlongRouteMeters, sampleIndex) => {
      // Convert route distance into a proportional position
      // along the decoded geometry.
      const geometryTargetDistance =
        (distanceAlongRouteMeters / input.totalDistanceMeters) *
        geometryDistanceMeters;

      const coordinate = interpolateCoordinate(
        geometry,
        geometryTargetDistance,
        geometryDistanceMeters,
      );

      const arrivalTime = useStepDurations
        ? calculateStepBasedArrivalTime(
            distanceAlongRouteMeters,
            input,
          )
        : calculateFallbackArrivalTime(
            distanceAlongRouteMeters,
            input,
          );

      return {
        sampleIndex,
        coordinate,
        distanceAlongRouteMeters,
        arrivalTime,
      };
    },
  );

  return {
    samples,
    effectiveIntervalMeters,
    etaSource,
    totalDistanceMeters: input.totalDistanceMeters,
  };
}

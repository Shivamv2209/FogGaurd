const API_BASE_URL =
  "https://hf1svwh70d.execute-api.ap-south-1.amazonaws.com/Prod";

// ---------- Shared types ----------

export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface FogSegment {
  segmentIndex: number;
  startSampleIndex: number;
  endSampleIndex: number;
  startDistanceMeters: number;
  endDistanceMeters: number;
  riskLevel: "low" | "moderate" | "high" | "severe";
  minVisibilityMeters: number;
  assessedSampleCount: number;
  totalSampleCount: number;
  confidence: "complete" | "partial";
}

export interface RoutePlanRequest {
  origin: Coordinates;
  destination: Coordinates;
  departureTime: string;
}

// ---------- Places types ----------

export interface PlaceSuggestion {
  placeId: string;
  mainText: string;
  secondaryText: string;
  fullText: string;
}

export interface PlaceDetails {
  placeId: string;
  name: string;
  address: string;
  location: Coordinates;
}

export interface NearbyStoppingPlace {
  placeId: string;
  name: string;
  address: string;
  location: Coordinates;
  distanceMeters: number;
}

export interface NearbyPlacesResponse {
  message: string;
  data: {
    places: NearbyStoppingPlace[];
    recommendedPlace: NearbyStoppingPlace | null;
  };
}

// ---------- API response types ----------

interface ApiResponse<T> {
  message: string;
  data: T;
}

export interface RoutePlanResponse {
  message: string;
  data: {
    route: {
      coordinates: Coordinates[];
      totalDistanceMeters: number;
      totalDurationSeconds: number;
      [key: string]: unknown;
    };
    fogAnalysis: {
      segments: FogSegment[];
      sampleAssessments: unknown[];
      [key: string]: unknown;
    };
  };
}

// ---------- Shared request helper ----------

async function post<T>(
  endpoint: string,
  body: unknown,
): Promise<T> {
  const response = await fetch(
    `${API_BASE_URL}${endpoint}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    },
  );

  const data = await response.json();

  if (!response.ok) {
  console.error("API request failed:", {
    endpoint,
    status: response.status,
    response: data,
  });

  throw new Error(
    data.message || `Request failed (${response.status})`,
  );
}

  return data as T;
}

// ---------- Google Places autocomplete ----------

export async function searchPlaces(
  input: string,
  sessionToken: string,
): Promise<PlaceSuggestion[]> {
  const response = await post<
    ApiResponse<{ suggestions: PlaceSuggestion[] }>
  >("/places/autocomplete", {
    input,
    sessionToken,
  });

  return response.data.suggestions;
}

// ---------- Google Place Details ----------

export async function getPlaceDetails(
  placeId: string,
  sessionToken: string,
): Promise<PlaceDetails> {
  const response = await post<
    ApiResponse<{ place: PlaceDetails }>
  >("/places/details", {
    placeId,
    sessionToken,
  });

  return response.data.place;
}

// ---------- Route planning + fog analysis ----------

export async function planRoute(
  request: RoutePlanRequest,
): Promise<RoutePlanResponse> {
  return post<RoutePlanResponse>(
    "/routes/plan",
    request,
  );
}

// ---------- Nearby stopping places ----------

export async function findNearbyStoppingPlaces(
  location: Coordinates,
): Promise<NearbyPlacesResponse> {
  return post<NearbyPlacesResponse>(
    "/places/nearby",
    {
      latitude: location.latitude,
      longitude: location.longitude,
    },
  );
}

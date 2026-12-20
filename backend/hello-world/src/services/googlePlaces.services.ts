import { getGoogleApiKey } from "./secretsManager.services.js";

const PLACES_AUTOCOMPLETE_URL =
  "https://places.googleapis.com/v1/places:autocomplete";

const PLACES_DETAILS_URL = "https://places.googleapis.com/v1/places";

const REQUEST_TIMEOUT_MS = 8000;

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
  location: {
    latitude: number;
    longitude: number;
  };
}

interface AutocompleteResponse {
  suggestions?: Array<{
    placePrediction?: {
      placeId?: string;
      text?: { text?: string };
      structuredFormat?: {
        mainText?: { text?: string };
        secondaryText?: { text?: string };
      };
    };
  }>;
}

interface PlaceDetailsResponse {
  id?: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  location?: {
    latitude?: number;
    longitude?: number;
  };
}

function validateSessionToken(sessionToken: string): void {
  if (
    typeof sessionToken !== "string" ||
    sessionToken.length < 16 ||
    sessionToken.length > 256
  ) {
    throw new Error("Invalid session token");
  }
}

export async function autocompletePlaces(
  input: string,
  sessionToken: string,
): Promise<PlaceSuggestion[]> {
  const query = input.trim();

  if (query.length < 2 || query.length > 200) {
    throw new Error("Search input must contain 2 to 200 characters");
  }

  validateSessionToken(sessionToken);

  const apiKey = await getGoogleApiKey("places");

  const response = await fetch(PLACES_AUTOCOMPLETE_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": apiKey,
      "X-Goog-FieldMask": [
        "suggestions.placePrediction.placeId",
        "suggestions.placePrediction.text.text",
        "suggestions.placePrediction.structuredFormat.mainText.text",
        "suggestions.placePrediction.structuredFormat.secondaryText.text",
      ].join(","),
    },
    body: JSON.stringify({
      input: query,
      sessionToken,
      includedRegionCodes: ["in"],
      languageCode: "en",
    }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (!response.ok) {
    const errorBody = await response.text();

    console.error("Google Places Autocomplete error:", {
      status: response.status,
      body: errorBody,
    });

    throw new Error("Google Places Autocomplete request failed");
  }

  const result = (await response.json()) as AutocompleteResponse;

  return (result.suggestions ?? [])
    .filter((item) => item.placePrediction?.placeId)
    .map((item) => {
      const prediction = item.placePrediction!;

      return {
        placeId: prediction.placeId!,
        mainText:
          prediction.structuredFormat?.mainText?.text ??
          prediction.text?.text ??
          "",
        secondaryText: prediction.structuredFormat?.secondaryText?.text ?? "",
        fullText: prediction.text?.text ?? "",
      };
    });
}

export async function getPlaceDetails(
  placeId: string,
  sessionToken: string,
): Promise<PlaceDetails> {
  if (typeof placeId !== "string" || !placeId.trim() || placeId.length > 512) {
    throw new Error("Invalid place ID");
  }

  validateSessionToken(sessionToken);

  const apiKey = await getGoogleApiKey("places");

  const url = new URL(`${PLACES_DETAILS_URL}/${encodeURIComponent(placeId)}`);

  url.searchParams.set("sessionToken", sessionToken);

  const response = await fetch(url, {
    method: "GET",
    headers: {
      "X-Goog-Api-Key": apiKey,
      "X-Goog-FieldMask": "id,displayName,formattedAddress,location",
    },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (!response.ok) {
    const errorBody = await response.text();

    console.error("Google Places Details error:", {
      status: response.status,
      body: errorBody,
    });

    throw new Error("Google Places Details request failed");
  }

  const result = (await response.json()) as PlaceDetailsResponse;

  const latitude = result.location?.latitude;
  const longitude = result.location?.longitude;

  if (!result.id || !Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    throw new Error("Google Places returned invalid place details");
  }

  return {
    placeId: result.id,
    name: result.displayName?.text ?? "",
    address: result.formattedAddress ?? "",
    location: {
      latitude: latitude!,
      longitude: longitude!,
    },
  };
}

export interface NearbyStoppingPlace {
  placeId: string;
  name: string;
  address: string;
  location: {
    latitude: number;
    longitude: number;
  };
  distanceMeters: number;
}

interface NearbyPlacesResponse {
  places?: Array<{
    id?: string;
    displayName?: {
      text?: string;
    };
    formattedAddress?: string;
    location?: {
      latitude?: number;
      longitude?: number;
    };
    types?: string[];
    primaryType?: string;
  }>;
}

function calculateDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const earthRadius = 6371000;
  const toRadians = (degrees: number) => (degrees * Math.PI) / 180;

  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLon / 2) ** 2;

  return earthRadius * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export async function findNearbyStoppingPlaces(
  latitude: number,
  longitude: number,
): Promise<NearbyStoppingPlace[]> {
  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) {
    throw new Error("Invalid location coordinates");
  }

  const apiKey = await getGoogleApiKey("places");

  const response = await fetch(
    "https://places.googleapis.com/v1/places:searchNearby",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": apiKey,
        "X-Goog-FieldMask": [
          "places.id",
          "places.displayName",
          "places.formattedAddress",
          "places.location",
          "places.types",
          "places.primaryType",
        ].join(","),
      },
      body: JSON.stringify({
        includedTypes: ["gas_station", "restaurant"],
        maxResultCount: 20,
        rankPreference: "DISTANCE",
        locationRestriction: {
          circle: {
            center: {
              latitude,
              longitude,
            },
            radius: 5000,
          },
        },
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    },
  );

  if (!response.ok) {
    const errorBody = await response.text();

    console.error("Google Nearby Search error:", {
      status: response.status,
      body: errorBody,
    });

    throw new Error("Nearby stopping-place search failed");
  }

  const result = (await response.json()) as NearbyPlacesResponse;

  const allowedTypes = new Set(["gas_station", "restaurant"]);

  return (result.places ?? [])
    .filter((place) => {
      if (
        !place.id ||
        !place.location ||
        typeof place.location.latitude !== "number" ||
        typeof place.location.longitude !== "number" ||
        !Number.isFinite(place.location.latitude) ||
        !Number.isFinite(place.location.longitude)
      ) {
        return false;
      }

      const types = new Set(place.types ?? []);

      if (place.primaryType) {
        types.add(place.primaryType);
      }

      const primaryType = place.primaryType ?? "";

      return allowedTypes.has(primaryType);
    })
    .map((place) => {
      const placeLatitude = place.location!.latitude!;
      const placeLongitude = place.location!.longitude!;

      const distanceMeters = Math.round(
        calculateDistanceMeters(
          latitude,
          longitude,
          placeLatitude,
          placeLongitude,
        ),
      );

      return {
        placeId: place.id!,
        name: place.displayName?.text ?? "Nearby stopping place",
        address: place.formattedAddress ?? "",
        location: {
          latitude: placeLatitude,
          longitude: placeLongitude,
        },
        distanceMeters,
      };
    })
    .filter((place) => place.distanceMeters >= 30)
    .sort((a, b) => a.distanceMeters - b.distanceMeters);
}

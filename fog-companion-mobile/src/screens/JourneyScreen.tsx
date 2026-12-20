import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Keyboard,
  Text,
  TextInput,
  View,
  TouchableWithoutFeedback,
} from "react-native";
import MapView, { Marker, Polyline, Region } from "react-native-maps";
import * as Location from "expo-location";
import * as Crypto from "expo-crypto";

import type { TranslationStrings } from "../i18n/translations";
import {
  requestLocationPermission,
  getCurrentLocation,
  watchLocation,
} from "../services/locationService";

import {
  searchPlaces,
  getPlaceDetails,
  planRoute,
  findNearbyStoppingPlaces,
  type PlaceSuggestion,
  type PlaceDetails,
  type RoutePlanResponse,
  type Coordinates,
  type FogSegment,
} from "../services/routeApi";
import {
  speakJourneySummary,
  speakAlertTwice,
  speakNearbyPlace,
} from "../services/voiceAlert";

interface JourneyScreenProps {
  t: TranslationStrings;
  language: "en" | "hi";
  onBack: () => void;
}

interface FogRouteSection {
  segmentIndex: number;
  riskLevel: FogSegment["riskLevel"];
  minVisibilityMeters: number;
  coordinates: Coordinates[];
  startDistanceMeters: number;
  endDistanceMeters: number;
}

function haversineDistance(a: Coordinates, b: Coordinates): number {
  const earthRadius = 6371000;
  const toRadians = (degrees: number) => (degrees * Math.PI) / 180;

  const lat1 = toRadians(a.latitude);
  const lat2 = toRadians(b.latitude);
  const deltaLat = toRadians(b.latitude - a.latitude);
  const deltaLon = toRadians(b.longitude - a.longitude);

  const value =
    Math.sin(deltaLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(deltaLon / 2) ** 2;

  return 2 * earthRadius * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value));
}

function interpolateCoordinate(
  start: Coordinates,
  end: Coordinates,
  fraction: number,
): Coordinates {
  return {
    latitude: start.latitude + (end.latitude - start.latitude) * fraction,
    longitude: start.longitude + (end.longitude - start.longitude) * fraction,
  };
}

function splitRouteByFogSegments(
  routeCoordinates: Coordinates[],
  segments: FogSegment[],
  routeDistanceMeters: number,
): FogRouteSection[] {
  if (routeCoordinates.length < 2 || routeDistanceMeters <= 0) {
    return [];
  }

  // Calculate cumulative distance along the actual route geometry.
  const cumulativeDistances = [0];

  for (let i = 1; i < routeCoordinates.length; i++) {
    cumulativeDistances.push(
      cumulativeDistances[i - 1] +
        haversineDistance(routeCoordinates[i - 1], routeCoordinates[i]),
    );
  }

  const geometryLength = cumulativeDistances[cumulativeDistances.length - 1];

  if (geometryLength <= 0) return [];

  // Scale backend distances to the decoded geometry length.
  const distanceScale = geometryLength / routeDistanceMeters;

  function findSegmentIndex(distance: number): number {
    let low = 0;
    let high = cumulativeDistances.length - 1;

    while (low < high - 1) {
      const mid = Math.floor((low + high) / 2);

      if (cumulativeDistances[mid] <= distance) {
        low = mid;
      } else {
        high = mid;
      }
    }

    return low;
  }

  function coordinateAtDistance(distance: number): Coordinates {
    if (distance <= 0) return routeCoordinates[0];
    if (distance >= geometryLength) {
      return routeCoordinates[routeCoordinates.length - 1];
    }

    const index = findSegmentIndex(distance);
    const startDistance = cumulativeDistances[index];
    const endDistance = cumulativeDistances[index + 1];

    const fraction = (distance - startDistance) / (endDistance - startDistance);

    return interpolateCoordinate(
      routeCoordinates[index],
      routeCoordinates[index + 1],
      fraction,
    );
  }

  return segments.map((segment) => {
    const startDistance = Math.max(
      0,
      Math.min(geometryLength, segment.startDistanceMeters * distanceScale),
    );

    const endDistance = Math.max(
      startDistance,
      Math.min(geometryLength, segment.endDistanceMeters * distanceScale),
    );

    const startIndex = findSegmentIndex(startDistance);
    const endIndex = findSegmentIndex(endDistance);

    const coordinates: Coordinates[] = [coordinateAtDistance(startDistance)];

    // Include all original route points between the interpolated boundaries.
    for (let i = startIndex + 1; i <= endIndex; i++) {
      if (cumulativeDistances[i] < endDistance) {
        coordinates.push(routeCoordinates[i]);
      }
    }

    coordinates.push(coordinateAtDistance(endDistance));

    return {
      segmentIndex: segment.segmentIndex,
      riskLevel: segment.riskLevel,
      minVisibilityMeters: segment.minVisibilityMeters,
      startDistanceMeters: startDistance,
      endDistanceMeters: endDistance,
      coordinates,
    };
  });
}

function getRouteProgressMeters(
  location: Coordinates,
  routeCoordinates: Coordinates[],
): number | null {
  if (routeCoordinates.length < 2) return null;

  const EARTH_RADIUS = 6371000;
  const toRadians = (degrees: number) => (degrees * Math.PI) / 180;

  let cumulativeDistance = 0;
  let bestDistanceSquared = Infinity;
  let bestProgress = 0;

  for (let i = 1; i < routeCoordinates.length; i++) {
    const start = routeCoordinates[i - 1];
    const end = routeCoordinates[i];

    // Project the route segment into local metres around the GPS position.
    const cosLatitude = Math.cos(toRadians(location.latitude));

    const x1 =
      EARTH_RADIUS *
      toRadians(start.longitude - location.longitude) *
      cosLatitude;
    const y1 = EARTH_RADIUS * toRadians(start.latitude - location.latitude);

    const x2 =
      EARTH_RADIUS *
      toRadians(end.longitude - location.longitude) *
      cosLatitude;
    const y2 = EARTH_RADIUS * toRadians(end.latitude - location.latitude);

    const dx = x2 - x1;
    const dy = y2 - y1;

    const lengthSquared = dx * dx + dy * dy;

    const fraction =
      lengthSquared === 0
        ? 0
        : Math.max(0, Math.min(1, -(x1 * dx + y1 * dy) / lengthSquared));

    const nearestX = x1 + fraction * dx;
    const nearestY = y1 + fraction * dy;

    const distanceSquared = nearestX ** 2 + nearestY ** 2;

    const segmentLength = haversineDistance(start, end);

    if (distanceSquared < bestDistanceSquared) {
      bestDistanceSquared = distanceSquared;
      bestProgress = cumulativeDistance + fraction * segmentLength;
    }

    cumulativeDistance += segmentLength;
  }

  // Ignore GPS fixes that are too far from the planned route.
  if (bestDistanceSquared > 150 ** 2) return null;

  return bestProgress;
}

export default function JourneyScreen({
  t,
  language,
  onBack,
}: JourneyScreenProps) {
  const [origin, setOrigin] = useState(t.currentLocation);
  const [destination, setDestination] = useState("");

  const [currentLocation, setCurrentLocation] =
    useState<Location.LocationObject | null>(null);

  const [selectedDestination, setSelectedDestination] =
    useState<PlaceDetails | null>(null);

  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [searchingPlaces, setSearchingPlaces] = useState(false);
  const [loadingPlaceDetails, setLoadingPlaceDetails] = useState(false);

  const [loadingLocation, setLoadingLocation] = useState(true);
  const [journeyActive, setJourneyActive] = useState(false);
  const [routeData, setRouteData] = useState<RoutePlanResponse["data"] | null>(
    null,
  );

  const [planningRoute, setPlanningRoute] = useState(false);
  const [error, setError] = useState("");
  const [selectedOrigin, setSelectedOrigin] =
    useState<PlaceDetails | null>(null);
  const [originWasEdited, setOriginWasEdited] = useState(false);

  const [originSuggestions, setOriginSuggestions] =
    useState<PlaceSuggestion[]>([]);
  const [searchingOrigin, setSearchingOrigin] = useState(false);
  const [loadingOriginDetails, setLoadingOriginDetails] = useState(false);

  const warnedSegmentsRef = useRef<Set<number>>(new Set());

  const fogRouteSections = useMemo(() => {
  if (!routeData) return [];

  const sections = splitRouteByFogSegments(
    routeData.route.coordinates,
    routeData.fogAnalysis.segments,
    routeData.route.totalDistanceMeters,
  );

  // TEMPORARY VOICE WARNING TEST
  if (sections.length === 0) return sections;

  const firstSection = sections[0];

  return [
    {
      ...firstSection,
      segmentIndex: 999,
      riskLevel: "severe" as const,
      startDistanceMeters: 2000,
      endDistanceMeters: 5000,
    },
    ...sections.slice(1),
  ];
}, [routeData]);

  const fogSummary = useMemo(() => {
    if (!routeData) return null;

    const segments = routeData.fogAnalysis.segments;

    if (segments.length === 0) return null;

    const riskOrder = ["low", "moderate", "high", "severe"];

    const counts = {
      low: 0,
      moderate: 0,
      high: 0,
      severe: 0,
    };

    segments.forEach((segment) => {
      counts[segment.riskLevel]++;
    });

    const overallRisk = riskOrder.reduce(
      (highest, current) =>
        counts[current as keyof typeof counts] > 0 ? current : highest,
      "low",
    );

    const minimumVisibility = Math.min(
      ...segments.map((segment) => segment.minVisibilityMeters),
    );

    return {
      overallRisk,
      minimumVisibility,
      counts,
      distanceKm: routeData.route.totalDistanceMeters / 1000,
      durationMinutes: Math.round(routeData.route.totalDurationSeconds / 60),
    };
  }, [routeData]);

  const mapRef = useRef<MapView | null>(null);
  const subscriptionRef = useRef<Location.LocationSubscription | null>(null);

  // Each input owns an independent Google Places autocomplete session.
  const originSessionTokenRef = useRef<string | null>(null);
  const destinationSessionTokenRef = useRef<string | null>(null);

  // Separate request counters prevent stale results from either input.
  const originSearchRequestRef = useRef(0);
  const destinationSearchRequestRef = useRef(0);

  useEffect(() => {
    async function detectLocation() {
      try {
        setLoadingLocation(true);
        setError("");

        const permissionGranted = await requestLocationPermission();

        if (!permissionGranted) {
          setError(t.permissionDenied);
          return;
        }

        const location = await getCurrentLocation();
        setCurrentLocation(location);
      } catch (err) {
        console.error("Location detection failed:", err);
        setError(t.locationUnavailable);
      } finally {
        setLoadingLocation(false);
      }
    }

    detectLocation();

    return () => {
      subscriptionRef.current?.remove();
    };
  }, []);

  useEffect(() => {
    if (!journeyActive || !currentLocation || !routeData) return;

    const routeProgress = getRouteProgressMeters(
      {
        latitude: currentLocation.coords.latitude,
        longitude: currentLocation.coords.longitude,
      },
      routeData.route.coordinates,
    );

    if (routeProgress === null) return;

    const upcomingSection = fogRouteSections
      .filter(
        (section) =>
          ["moderate", "high", "severe"].includes(section.riskLevel) &&
          !warnedSegmentsRef.current.has(section.segmentIndex) &&
          section.startDistanceMeters > routeProgress,
      )
      .sort((a, b) => a.startDistanceMeters - b.startDistanceMeters)[0];

    if (!upcomingSection) return;

    const distanceToFog = upcomingSection.startDistanceMeters - routeProgress;
    if (distanceToFog > 2500) return;

    // Mark immediately so subsequent GPS updates cannot repeat the warning.
    warnedSegmentsRef.current.add(upcomingSection.segmentIndex);

    const risk = upcomingSection.riskLevel;
    const warningMessage =
      language === "hi"
        ? `चेतावनी। लगभग ढाई किलोमीटर आगे ${
            risk === "moderate"
              ? "मध्यम"
              : risk === "high"
                ? "घना"
                : "बहुत घना"
          } कोहरा है। कृपया गति धीमी रखें और सावधानी से वाहन चलाएँ।`
        : `Warning. ${
            risk === "moderate"
              ? "Moderate"
              : risk === "high"
                ? "High"
                : "Severe"
          } fog ahead in approximately 2.5 kilometres. Please slow down and drive carefully.`;

    void speakAlertTwice(warningMessage, language);

    if (risk === "severe") {
      void findNearbyStoppingPlaces({
        latitude: currentLocation.coords.latitude,
        longitude: currentLocation.coords.longitude,
      })
        .then((response) => {
          const place =
            response.data.recommendedPlace ?? response.data.places[0];

          if (!place) {
            console.log("No nearby stopping places found.");
            return;
          }

          const distanceText =
            place.distanceMeters >= 1000
              ? `${(place.distanceMeters / 1000).toFixed(1)} kilometres`
              : `${Math.round(place.distanceMeters)} metres`;

          const placeMessage =
            language === "hi"
              ? `पास में एक सुझाया गया स्थान ${place.name} है, जो लगभग ${distanceText} दूर है। वहाँ तभी रुकें जब आप सुरक्षित रूप से सड़क से बाहर जा सकें।`
              : `A suggested nearby place is ${place.name}, approximately ${distanceText} away. Stop there only if you can safely leave the road.`;

          speakNearbyPlace(placeMessage, language);
        })
        .catch((err) => {
          console.error("Nearby places lookup failed:", err);
        });
    }
  }, [currentLocation, journeyActive, routeData, fogRouteSections, language]);

  // Search Google Places when the origin text changes.
  useEffect(() => {
    if (selectedOrigin) {
      setOriginSuggestions([]);
      setSearchingOrigin(false);
      return;
    }

    // The untouched default origin means "use the device's current location".
    if (!originWasEdited) {
      setOriginSuggestions([]);
      setSearchingOrigin(false);
      return;
    }

    const requestId = ++originSearchRequestRef.current;
    const query = origin.trim();

    if (query.length < 2) {
      setOriginSuggestions([]);
      setSearchingOrigin(false);
      return;
    }

    const timeout = setTimeout(async () => {
      try {
        setSearchingOrigin(true);

        if (!originSessionTokenRef.current) {
          originSessionTokenRef.current = Crypto.randomUUID();
        }

        const results = await searchPlaces(
          query,
          originSessionTokenRef.current,
        );

        if (requestId === originSearchRequestRef.current) {
          setOriginSuggestions(results);
        }
      } catch (err) {
        console.error("Origin autocomplete failed:", err);

        if (requestId === originSearchRequestRef.current) {
          setOriginSuggestions([]);
        }
      } finally {
        if (requestId === originSearchRequestRef.current) {
          setSearchingOrigin(false);
        }
      }
    }, 350);

    return () => {
      clearTimeout(timeout);
    };
  }, [origin, originWasEdited, selectedOrigin]);

  // Search Google Places when the destination text changes.
  useEffect(() => {
    if (selectedDestination) {
      setSuggestions([]);
      setSearchingPlaces(false);
      return;
    }

    const requestId = ++destinationSearchRequestRef.current;
    const query = destination.trim();

    if (query.length < 2) {
      setSuggestions([]);
      setSearchingPlaces(false);
      return;
    }

    const timeout = setTimeout(async () => {
      try {
        setSearchingPlaces(true);

        if (!destinationSessionTokenRef.current) {
          destinationSessionTokenRef.current = Crypto.randomUUID();
        }

        const results = await searchPlaces(
          query,
          destinationSessionTokenRef.current,
        );

        if (requestId === destinationSearchRequestRef.current) {
          setSuggestions(results);
        }
      } catch (err) {
        console.error("Places autocomplete failed:", err);

        if (requestId === destinationSearchRequestRef.current) {
          setSuggestions([]);
        }
      } finally {
        if (requestId === destinationSearchRequestRef.current) {
          setSearchingPlaces(false);
        }
      }
    }, 350);

    return () => {
      clearTimeout(timeout);
    };
  }, [destination, selectedDestination]);

  async function handleSelectOrigin(suggestion: PlaceSuggestion) {
    Keyboard.dismiss();
    originSearchRequestRef.current++;

    const sessionToken = originSessionTokenRef.current;

    if (!sessionToken) {
      setError("Please search for the origin again.");
      return;
    }

    try {
      setLoadingOriginDetails(true);
      setError("");
      setOriginSuggestions([]);

      const place = await getPlaceDetails(suggestion.placeId, sessionToken);

      setSelectedOrigin(place);
      setOrigin(place.name);
      setOriginWasEdited(true);
      originSessionTokenRef.current = null;
    } catch (err) {
      console.error("Origin place details lookup failed:", err);
      setError("Could not retrieve origin details. Please try again.");
    } finally {
      setLoadingOriginDetails(false);
    }
  }

  async function handleSelectDestination(suggestion: PlaceSuggestion) {
    Keyboard.dismiss();
    destinationSearchRequestRef.current++;

    const sessionToken = destinationSessionTokenRef.current;

    if (!sessionToken) {
      setError("Please search for the destination again.");
      return;
    }

    try {
      setLoadingPlaceDetails(true);
      setError("");
      setSuggestions([]);

      const place = await getPlaceDetails(suggestion.placeId, sessionToken);

      setSelectedDestination(place);
      setDestination(place.name);

      // A new search must use a new session token.
      destinationSessionTokenRef.current = null;
    } catch (err) {
      console.error("Place details lookup failed:", err);
      setError("Could not retrieve destination details. Please try again.");
    } finally {
      setLoadingPlaceDetails(false);
    }
  }

  function handleOriginChange(value: string) {
    setOrigin(value);
    setOriginWasEdited(true);
    setSelectedOrigin(null);
    setError("");

    if (!originSessionTokenRef.current) {
      originSessionTokenRef.current = Crypto.randomUUID();
    }
  }

  function handleDestinationChange(value: string) {
    setDestination(value);
    setSelectedDestination(null);
    setError("");

    if (!destinationSessionTokenRef.current) {
      destinationSessionTokenRef.current = Crypto.randomUUID();
    }
  }

  function handleSwapLocations() {
    // Keep swapping limited to two confirmed places. The default GPS origin
    // is not a PlaceDetails object, so it cannot safely become a destination.
    if (!selectedOrigin || !selectedDestination) return;

    const previousOrigin = selectedOrigin;
    const previousDestination = selectedDestination;

    setSelectedOrigin(previousDestination);
    setOrigin(previousDestination.name);
    setSelectedDestination(previousOrigin);
    setDestination(previousOrigin.name);

    setOriginWasEdited(true);
    setOriginSuggestions([]);
    setSuggestions([]);
    setSearchingOrigin(false);
    setSearchingPlaces(false);
    setError("");

    // Swapping starts fresh autocomplete sessions for any subsequent edits.
    originSessionTokenRef.current = null;
    destinationSessionTokenRef.current = null;
    originSearchRequestRef.current++;
    destinationSearchRequestRef.current++;
  }

  async function handleStartJourney() {
    Keyboard.dismiss();

    if (!selectedDestination) {
      setError("Please select a destination from the suggestions.");
      return;
    }

    if (originWasEdited && !selectedOrigin) {
      setError("Please select an origin from the suggestions.");
      return;
    }

    if (!currentLocation) {
      setError(t.locationUnavailable);
      return;
    }

    try {
      setError("");
      setPlanningRoute(true);

      // First: ask our backend to calculate the route
      // and analyze its fog risk.
      const result = await planRoute({
        origin: selectedOrigin
          ? selectedOrigin.location
          : {
              latitude: currentLocation.coords.latitude,
              longitude: currentLocation.coords.longitude,
            },
        destination: selectedDestination.location,
        departureTime: new Date(Date.now() + 2 * 60 * 1000).toISOString(),
      });

      // Reset warning history only when a new route has been planned.
      warnedSegmentsRef.current.clear();
      setRouteData(result.data);
      const voiceLanguage = language === "hi" ? "hi" : "en";

      const segments = result.data.fogAnalysis.segments;

      const riskPriority = {
        low: 0,
        moderate: 1,
        high: 2,
        severe: 3,
      } as const;

      const overallRisk = segments.reduce(
        (highest, segment) =>
          riskPriority[segment.riskLevel] > riskPriority[highest]
            ? segment.riskLevel
            : highest,
        "low" as keyof typeof riskPriority,
      );

      const minimumVisibility =
        segments.length > 0
          ? Math.min(...segments.map((segment) => segment.minVisibilityMeters))
          : null;

      const riskLabel =
        voiceLanguage === "hi"
          ? {
              low: "कम",
              moderate: "मध्यम",
              high: "ज़्यादा",
              severe: "बहुत ज़्यादा",
            }[overallRisk]
          : overallRisk;

      const summaryMessage =
        voiceLanguage === "hi"
          ? `आपकी यात्रा का कोहरा पूर्वानुमान तैयार है। पूरे मार्ग में कोहरे का जोखिम ${riskLabel} है। ${
              minimumVisibility !== null
                ? `न्यूनतम अनुमानित दृश्यता ${minimumVisibility} मीटर है।`
                : ""
            } कृपया सावधानी से वाहन चलाएँ।`
          : `Your route fog forecast is ready. The overall fog risk is ${riskLabel}. ${
              minimumVisibility !== null
                ? `The minimum estimated visibility is ${minimumVisibility} metres.`
                : ""
            } Please drive carefully.`;

      void speakJourneySummary(summaryMessage, voiceLanguage);
      // Second: fit the map to the returned route.
      if (result.data.route.coordinates.length > 0) {
        mapRef.current?.fitToCoordinates(result.data.route.coordinates, {
          edgePadding: {
            top: 80,
            right: 50,
            bottom: 80,
            left: 50,
          },
          animated: true,
        });
      }

      // Third: start GPS tracking only after successful planning.
      const subscription = await watchLocation((location) => {
        setCurrentLocation(location);
      });

      subscriptionRef.current = subscription;
      setJourneyActive(true);
    } catch (err) {
      console.error("Journey planning failed:", err);
      setError(
        err instanceof Error
          ? err.message
          : "Could not plan your journey. Please try again.",
      );
    } finally {
      setPlanningRoute(false);
    }
  }

  function handleEndJourney() {
    subscriptionRef.current?.remove();
    subscriptionRef.current = null;
    setJourneyActive(false);
  }

  function handleRecenter() {
    if (!currentLocation) return;

    const region: Region = {
      latitude: currentLocation.coords.latitude,
      longitude: currentLocation.coords.longitude,
      latitudeDelta: 0.01,
      longitudeDelta: 0.01,
    };

    mapRef.current?.animateToRegion(region, 500);
  }

  const region: Region | undefined = currentLocation
    ? {
        latitude: currentLocation.coords.latitude,
        longitude: currentLocation.coords.longitude,
        latitudeDelta: 0.01,
        longitudeDelta: 0.01,
      }
    : undefined;

  return (
    <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
      <View style={styles.container}>
        <View style={styles.header}>
          {!journeyActive && (
            <Pressable onPress={onBack}>
              <Text style={styles.backText}>‹ {t.back}</Text>
            </Pressable>
          )}

          <Text style={styles.title}>
            {journeyActive ? t.journeyActive : t.journey}
          </Text>
        </View>

        {!journeyActive && (
          <View style={styles.form}>
            <Text style={styles.label}>{t.origin}</Text>

            <TextInput
              style={styles.input}
              value={origin}
              onChangeText={handleOriginChange}
              placeholder={t.originPlaceholder}
              autoCorrect={false}
              autoCapitalize="words"
            />

            {loadingOriginDetails && (
              <View style={styles.searchStatus}>
                <ActivityIndicator size="small" />
                <Text style={styles.searchStatusText}>
                  Getting origin details...
                </Text>
              </View>
            )}

            {searchingOrigin && (
              <View style={styles.searchStatus}>
                <ActivityIndicator size="small" />
                <Text style={styles.searchStatusText}>Searching places...</Text>
              </View>
            )}

            {originSuggestions.length > 0 && (
              <View style={styles.suggestionsContainer}>
                {originSuggestions.map((item) => (
                  <Pressable
                    key={item.placeId}
                    style={styles.suggestionItem}
                    onPress={() => handleSelectOrigin(item)}
                  >
                    <Text style={styles.suggestionMain}>{item.mainText}</Text>
                    <Text style={styles.suggestionSecondary}>
                      {item.secondaryText}
                    </Text>
                  </Pressable>
                ))}
              </View>
            )}

            {selectedOrigin ? (
              <Text style={styles.selectedText}>✓ Origin selected</Text>
            ) : !originWasEdited ? (
              <Text style={styles.selectedText}>
                ✓ Using your current location
              </Text>
            ) : null}

            <View style={styles.locationLabelsRow}>
              <Text style={styles.label}>{t.destination}</Text>
              <Pressable
                onPress={handleSwapLocations}
                disabled={!selectedOrigin || !selectedDestination}
                style={[
                  styles.swapButton,
                  (!selectedOrigin || !selectedDestination) &&
                    styles.swapButtonDisabled,
                ]}
              >
                <Text style={styles.swapButtonText}>⇅ Swap</Text>
              </Pressable>
            </View>

            <TextInput
              style={styles.input}
              value={destination}
              onChangeText={handleDestinationChange}
              placeholder={t.destinationPlaceholder}
              autoCorrect={false}
              autoCapitalize="words"
            />

            {loadingPlaceDetails && (
              <View style={styles.searchStatus}>
                <ActivityIndicator size="small" />
                <Text style={styles.searchStatusText}>
                  Getting destination details...
                </Text>
              </View>
            )}

            {searchingPlaces && (
              <View style={styles.searchStatus}>
                <ActivityIndicator size="small" />
                <Text style={styles.searchStatusText}>Searching places...</Text>
              </View>
            )}

            {suggestions.length > 0 && (
              <View style={styles.suggestionsContainer}>
                {suggestions.map((item) => (
                  <Pressable
                    key={item.placeId}
                    style={styles.suggestionItem}
                    onPress={() => handleSelectDestination(item)}
                  >
                    <Text style={styles.suggestionMain}>{item.mainText}</Text>
                    <Text style={styles.suggestionSecondary}>
                      {item.secondaryText}
                    </Text>
                  </Pressable>
                ))}
              </View>
            )}

            {selectedDestination && (
              <Text style={styles.selectedText}>✓ Destination selected</Text>
            )}
          </View>
        )}

        <View style={styles.mapContainer}>
          {loadingLocation ? (
            <View style={styles.emptyMap}>
              <ActivityIndicator size="large" />
              <Text style={styles.mapMessage}>{t.detectingLocation}</Text>
            </View>
          ) : region ? (
            <MapView
              ref={mapRef}
              style={styles.map}
              initialRegion={region}
              showsUserLocation={journeyActive}
              showsMyLocationButton={false}
              showsCompass
            >
              {!journeyActive && currentLocation && (
                <Marker
                  coordinate={{
                    latitude: currentLocation.coords.latitude,
                    longitude: currentLocation.coords.longitude,
                  }}
                  title={t.currentLocation}
                />
              )}

              {selectedOrigin && (
                <Marker
                  coordinate={{
                    latitude: selectedOrigin.location.latitude,
                    longitude: selectedOrigin.location.longitude,
                  }}
                  title={selectedOrigin.name}
                  pinColor="blue"
                />
              )}

              {selectedDestination && (
                <Marker
                  coordinate={{
                    latitude: selectedDestination.location.latitude,
                    longitude: selectedDestination.location.longitude,
                  }}
                  title={selectedDestination.name}
                  pinColor="green"
                />
              )}
              {fogRouteSections.map((section) => {
                const riskColors: Record<string, string> = {
                  low: "#16A34A",
                  moderate: "#EAB308",
                  high: "#F97316",
                  severe: "#DC2626",
                };

                return (
                  <Polyline
                    key={section.segmentIndex}
                    coordinates={section.coordinates}
                    strokeColor={riskColors[section.riskLevel] ?? "#2563EB"}
                    strokeWidth={6}
                    zIndex={2}
                  />
                );
              })}
            </MapView>
          ) : (
            <View style={styles.emptyMap}>
              <Text style={styles.mapMessage}>
                {error || t.locationUnavailable}
              </Text>

              <Pressable
                style={styles.retryButton}
                onPress={async () => {
                  setLoadingLocation(true);
                  setError("");

                  try {
                    const granted = await requestLocationPermission();

                    if (!granted) {
                      setError(t.permissionDenied);
                      return;
                    }

                    const location = await getCurrentLocation();
                    setCurrentLocation(location);
                  } catch {
                    setError(t.locationUnavailable);
                  } finally {
                    setLoadingLocation(false);
                  }
                }}
              >
                <Text style={styles.retryText}>{t.retryLocation}</Text>
              </Pressable>
            </View>
          )}

          {currentLocation && (
            <>
              <View style={styles.statusCard}>
                <View
                  style={[
                    styles.statusDot,
                    {
                      backgroundColor: journeyActive ? "#16A34A" : "#9CA3AF",
                    },
                  ]}
                />
                <Text style={styles.statusText}>
                  {journeyActive ? t.locationActive : t.locationReady}
                </Text>
              </View>

              <Pressable style={styles.recenterButton} onPress={handleRecenter}>
                <Text style={styles.recenterText}>◎</Text>
              </Pressable>
            </>
          )}
        </View>
        {fogSummary && (
          <View style={styles.fogSummary}>
            <View style={styles.summaryHeader}>
              <View>
                <Text style={styles.summaryTitle}>{t.Routeheading}</Text>
                <Text style={styles.summarySubtitle}>{t.SummarySubtitle}</Text>
              </View>

              <View
                style={[
                  styles.riskBadge,
                  {
                    backgroundColor: {
                      low: "#DCFCE7",
                      moderate: "#FEF9C3",
                      high: "#FFEDD5",
                      severe: "#FEE2E2",
                    }[fogSummary.overallRisk],
                  },
                ]}
              >
                <Text
                  style={[
                    styles.riskBadgeText,
                    {
                      color: {
                        low: "#15803D",
                        moderate: "#A16207",
                        high: "#C2410C",
                        severe: "#B91C1C",
                      }[fogSummary.overallRisk],
                    },
                  ]}
                >
                  {
                    {
                      low: t.lowRisk,
                      moderate: t.moderateRisk,
                      high: t.highRisk,
                      severe: t.severeRisk,
                    }[fogSummary.overallRisk]
                  }
                </Text>
              </View>
            </View>

            <View style={styles.summaryMetrics}>
              <View style={styles.metric}>
                <Text style={styles.metricValue}>
                  {(fogSummary.minimumVisibility / 1000).toFixed(1)} km
                </Text>
                <Text style={styles.metricLabel}>{t.minimumVisibility}</Text>
              </View>

              <View style={styles.metric}>
                <Text style={styles.metricValue}>
                  {fogSummary.distanceKm.toFixed(0)} km
                </Text>
                <Text style={styles.metricLabel}>{t.routeDistance}</Text>
              </View>

              <View style={styles.metric}>
                <Text style={styles.metricValue}>
                  {fogSummary.durationMinutes >= 60
                    ? `${Math.floor(fogSummary.durationMinutes / 60)}h ${fogSummary.durationMinutes % 60}m`
                    : `${fogSummary.durationMinutes} min`}
                </Text>
                <Text style={styles.metricLabel}>{t.estimatedDuration}</Text>
              </View>
            </View>

            <View style={styles.segmentSummary}>
              <Text style={styles.segmentTitle}>{t.segments}</Text>

              <View style={styles.segmentCounts}>
                {(
                  [
                    [t.lowRisk, fogSummary.counts.low, "#16A34A"],
                    [t.moderateRisk, fogSummary.counts.moderate, "#EAB308"],
                    [t.highRisk, fogSummary.counts.high, "#F97316"],
                    [t.severeRisk, fogSummary.counts.severe, "#DC2626"],
                  ] as const
                ).map(([label, count, color]) => (
                  <View key={label} style={styles.segmentItem}>
                    <View
                      style={[styles.segmentDot, { backgroundColor: color }]}
                    />
                    <Text style={styles.segmentCount}>{count}</Text>
                    <Text style={styles.segmentLabel}>{label}</Text>
                  </View>
                ))}
              </View>
            </View>

            <Text style={styles.forecastDisclaimer}>
              {t.fogForecastDisclaimer}
            </Text>
          </View>
        )}

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <View style={styles.controls}>
          <Pressable
            style={[styles.actionButton, journeyActive && styles.endButton]}
            onPress={journeyActive ? handleEndJourney : handleStartJourney}
            disabled={
              loadingLocation ||
              planningRoute ||
              !currentLocation ||
              loadingPlaceDetails ||
              loadingOriginDetails
            }
          >
            <Text style={styles.actionButtonText}>
              {planningRoute
                ? "Planning route..."
                : journeyActive
                  ? t.endJourney
                  : t.startJourney}
            </Text>
          </Pressable>
        </View>
      </View>
    </TouchableWithoutFeedback>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8FAFC",
  },
  header: {
    paddingHorizontal: 18,
    paddingVertical: 12,
    backgroundColor: "#FFFFFF",
  },
  backText: {
    color: "#2563EB",
    fontSize: 16,
    marginBottom: 12,
  },
  title: {
    fontSize: 22,
    fontWeight: "700",
    color: "#111827",
  },
  form: {
    padding: 16,
    backgroundColor: "#FFFFFF",
    zIndex: 2,
    elevation: 2,
  },
  label: {
    fontSize: 14,
    fontWeight: "600",
    color: "#374151",
    marginBottom: 8,
    marginTop: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: "#D1D5DB",
    borderRadius: 10,
    padding: 13,
    fontSize: 15,
    color: "#111827",
  },
  locationLabelsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  swapButton: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: "#EFF6FF",
    marginTop: 8,
  },
  swapButtonDisabled: {
    opacity: 0.4,
  },
  swapButtonText: {
    color: "#2563EB",
    fontSize: 12,
    fontWeight: "700",
  },
  searchStatus: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    gap: 8,
  },
  searchStatusText: {
    color: "#6B7280",
    fontSize: 13,
  },
  suggestionsContainer: {
    marginTop: 6,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 10,
    backgroundColor: "#FFFFFF",
    overflow: "hidden",
  },
  suggestionItem: {
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  suggestionMain: {
    fontSize: 14,
    fontWeight: "600",
    color: "#111827",
  },
  suggestionSecondary: {
    fontSize: 12,
    color: "#6B7280",
    marginTop: 4,
  },
  selectedText: {
    color: "#16A34A",
    fontSize: 12,
    fontWeight: "600",
    marginTop: 8,
  },
  mapContainer: {
    flex: 1,
    overflow: "hidden",
  },
  map: {
    flex: 1,
  },
  emptyMap: {
    flex: 1,
    backgroundColor: "#E5E7EB",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  mapMessage: {
    color: "#374151",
    textAlign: "center",
    marginTop: 12,
  },
  statusCard: {
    position: "absolute",
    top: 16,
    left: 16,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 20,
    elevation: 3,
  },
  statusDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    marginRight: 8,
  },
  statusText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#1F2937",
  },
  recenterButton: {
    position: "absolute",
    right: 16,
    bottom: 20,
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
    elevation: 4,
  },
  recenterText: {
    fontSize: 30,
    color: "#2563EB",
  },
  controls: {
    padding: 16,
    backgroundColor: "#FFFFFF",
  },
  actionButton: {
    backgroundColor: "#2563EB",
    padding: 16,
    borderRadius: 12,
    alignItems: "center",
  },
  endButton: {
    backgroundColor: "#DC2626",
  },
  actionButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
  },
  error: {
    color: "#DC2626",
    padding: 10,
    textAlign: "center",
  },
  retryButton: {
    backgroundColor: "#2563EB",
    padding: 12,
    borderRadius: 8,
    marginTop: 16,
  },
  retryText: {
    color: "#FFFFFF",
    fontWeight: "600",
  },
  fogSummary: {
    backgroundColor: "#FFFFFF",
    marginHorizontal: 12,
    marginTop: 10,
    marginBottom: 6,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },

  summaryHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  summaryTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#111827",
  },

  summarySubtitle: {
    fontSize: 11,
    color: "#6B7280",
    marginTop: 3,
  },

  riskBadge: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
  },

  riskBadgeText: {
    fontSize: 11,
    fontWeight: "800",
  },

  summaryMetrics: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 16,
    marginBottom: 14,
  },

  metric: {
    flex: 1,
  },

  metricValue: {
    fontSize: 17,
    fontWeight: "700",
    color: "#111827",
  },

  metricLabel: {
    fontSize: 11,
    color: "#6B7280",
    marginTop: 4,
  },

  segmentSummary: {
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
    paddingTop: 12,
  },

  segmentTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: "#374151",
    marginBottom: 10,
  },

  segmentCounts: {
    flexDirection: "row",
    justifyContent: "space-between",
  },

  segmentItem: {
    alignItems: "center",
    flex: 1,
  },

  segmentDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    marginBottom: 5,
  },

  segmentCount: {
    fontSize: 15,
    fontWeight: "700",
    color: "#111827",
  },

  segmentLabel: {
    fontSize: 10,
    color: "#6B7280",
    marginTop: 2,
  },

  forecastDisclaimer: {
    fontSize: 10,
    color: "#9CA3AF",
    marginTop: 12,
    lineHeight: 15,
  },
});

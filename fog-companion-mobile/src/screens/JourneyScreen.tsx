import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Keyboard,
  Text,
  TextInput,
  View,
  TouchableWithoutFeedback
} from "react-native";
import MapView, { Marker, Region } from "react-native-maps";
import * as Location from "expo-location";

import type { TranslationStrings } from "../i18n/translations";
import {
  requestLocationPermission,
  getCurrentLocation,
  watchLocation,
} from "../services/locationService";

interface JourneyScreenProps {
  t: TranslationStrings;
  onBack: () => void;
}

export default function JourneyScreen({
  t,
  onBack,
}: JourneyScreenProps) {
  const [origin, setOrigin] = useState(t.currentLocation);
  const [destination, setDestination] = useState("");

  const [currentLocation, setCurrentLocation] =
    useState<Location.LocationObject | null>(null);

  const [loadingLocation, setLoadingLocation] = useState(true);
  const [journeyActive, setJourneyActive] = useState(false);
  const [error, setError] = useState("");

  const mapRef = useRef<MapView | null>(null);
  const subscriptionRef =
    useRef<Location.LocationSubscription | null>(null);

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

  async function handleStartJourney() {
    Keyboard.dismiss();
    if (!destination.trim()) {
      setError(t.enterLocations);
      return;
    }

    if (!currentLocation) {
      setError(t.locationUnavailable);
      return;
    }

    try {
      setError("");

      const subscription = await watchLocation((location) => {
        setCurrentLocation(location);
      });

      subscriptionRef.current = subscription;
      setJourneyActive(true);
    } catch (err) {
      console.error("Could not start journey tracking:", err);
      setError(t.locationError);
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
    <TouchableWithoutFeedback
    onPress={Keyboard.dismiss}
    accessible={false}
  >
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
            onChangeText={setOrigin}
            placeholder={t.originPlaceholder}
          />

          <Text style={styles.label}>{t.destination}</Text>

          <TextInput
            style={styles.input}
            value={destination}
            onChangeText={setDestination}
            placeholder={t.destinationPlaceholder}
          />
        </View>
      )}

      <View style={styles.mapContainer}>
        {loadingLocation ? (
          <View style={styles.emptyMap}>
            <ActivityIndicator size="large" />
            <Text style={styles.mapMessage}>
              {t.detectingLocation}
            </Text>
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
                    backgroundColor: journeyActive
                      ? "#16A34A"
                      : "#9CA3AF",
                  },
                ]}
              />
              <Text style={styles.statusText}>
                {journeyActive ? t.locationActive : t.locationReady}
              </Text>
            </View>

            <Pressable
              style={styles.recenterButton}
              onPress={handleRecenter}
            >
              <Text style={styles.recenterText}>◎</Text>
            </Pressable>
          </>
        )}
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <View style={styles.controls}>
        <Pressable
          style={[
            styles.actionButton,
            journeyActive && styles.endButton,
          ]}
          onPress={
            journeyActive ? handleEndJourney : handleStartJourney
          }
          disabled={loadingLocation || !currentLocation}
        >
          <Text style={styles.actionButtonText}>
            {journeyActive ? t.endJourney : t.startJourney}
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
});

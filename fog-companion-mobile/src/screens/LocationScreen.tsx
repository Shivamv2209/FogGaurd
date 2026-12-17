
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import MapView, { Marker, Region } from "react-native-maps";
import * as Location from "expo-location";

import type { TranslationStrings } from "../i18n/translations";
import {
  requestLocationPermission,
  getCurrentLocation,
  watchLocation,
} from "../services/locationService";

interface LocationScreenProps {
  t: TranslationStrings;
  onBack: () => void;
}

export default function LocationScreen({
  t,
  onBack,
}: LocationScreenProps) {
  const [currentLocation, setCurrentLocation] =
    useState<Location.LocationObject | null>(null);

  const [tracking, setTracking] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const mapRef = useRef<MapView | null>(null);
  const subscriptionRef =
    useRef<Location.LocationSubscription | null>(null);

  useEffect(() => {
    return () => {
      subscriptionRef.current?.remove();
    };
  }, []);

  async function handleStartTracking() {
    if (tracking || loading) return;

    try {
      setLoading(true);
      setError("");

      const permissionGranted = await requestLocationPermission();

      if (!permissionGranted) {
        setError(t.permissionDenied);
        return;
      }

      const initialLocation = await getCurrentLocation();
      setCurrentLocation(initialLocation);

      const subscription = await watchLocation((location) => {
        setCurrentLocation(location);
      });

      subscriptionRef.current = subscription;
      setTracking(true);
    } catch (err) {
      console.error("Location tracking error:", err);
      setError(t.locationError);
    } finally {
      setLoading(false);
    }
  }

  function handleStopTracking() {
    subscriptionRef.current?.remove();
    subscriptionRef.current = null;
    setTracking(false);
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
    <View style={styles.container}>
      <View style={styles.header}>
        <Pressable onPress={onBack} style={styles.backButton}>
          <Text style={styles.backText}>‹ {t.back}</Text>
        </Pressable>

        <Text style={styles.title}>{t.location}</Text>
      </View>

      <View style={styles.mapContainer}>
        {region ? (
          <MapView
            ref={mapRef}
            style={styles.map}
            initialRegion={region}
            showsUserLocation={tracking}
            showsMyLocationButton={false}
            showsCompass
            showsScale
          >
            {!tracking && currentLocation && (
              <Marker
                coordinate={{
                  latitude: currentLocation.coords.latitude,
                  longitude: currentLocation.coords.longitude,
                }}
                title="Last known location"
              />
            )}
          </MapView>
        ) : (
          <View style={styles.emptyMap}>
            {loading ? (
              <ActivityIndicator size="large" />
            ) : (
              <>
                <Text style={styles.emptyTitle}>
                  {t.mapReady}
                </Text>
                <Text style={styles.emptySubtitle}>
                  {t.waitingLocation}
                </Text>
              </>
            )}
          </View>
        )}

        {currentLocation && (
          <Pressable
            style={styles.recenterButton}
            onPress={handleRecenter}
          >
            <Text style={styles.recenterText}>◎</Text>
          </Pressable>
        )}

        <View style={styles.statusCard}>
          <View
            style={[
              styles.statusDot,
              { backgroundColor: tracking ? "#16A34A" : "#9CA3AF" },
            ]}
          />
          <Text style={styles.statusText}>
            {tracking ? t.locationActive : t.locationInactive}
          </Text>
        </View>
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <View style={styles.controls}>
        <Pressable
          style={[
            styles.trackingButton,
            tracking && styles.stopButton,
            loading && styles.disabledButton,
          ]}
          onPress={tracking ? handleStopTracking : handleStartTracking}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.trackingButtonText}>
              {tracking ? t.stopTracking : t.startTracking}
            </Text>
          )}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8FAFC",
  },
  header: {
    height: 58,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    backgroundColor: "#FFFFFF",
  },
  backButton: {
    paddingVertical: 8,
    paddingRight: 16,
  },
  backText: {
    fontSize: 16,
    color: "#2563EB",
  },
  title: {
    fontSize: 19,
    fontWeight: "700",
    color: "#111827",
  },
  mapContainer: {
    flex: 1,
    position: "relative",
    overflow: "hidden",
  },
  map: {
    flex: 1,
  },
  emptyMap: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#E5E7EB",
    padding: 24,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1F2937",
  },
  emptySubtitle: {
    marginTop: 8,
    color: "#4B5563",
    textAlign: "center",
  },
  recenterButton: {
    position: "absolute",
    right: 16,
    bottom: 24,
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
  controls: {
    padding: 16,
    backgroundColor: "#FFFFFF",
  },
  trackingButton: {
    backgroundColor: "#2563EB",
    padding: 16,
    borderRadius: 12,
    alignItems: "center",
  },
  stopButton: {
    backgroundColor: "#DC2626",
  },
  disabledButton: {
    opacity: 0.6,
  },
  trackingButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
  },
  error: {
    color: "#DC2626",
    paddingHorizontal: 16,
    paddingTop: 8,
  },
});

import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import type * as Location from "expo-location";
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

  async function handleStartTracking() {
    setLoading(true);

    try {
      const granted = await requestLocationPermission();

      if (!granted) {
        Alert.alert("Permission", t.permissionDenied);
        return;
      }

      const initialLocation = await getCurrentLocation();
      setCurrentLocation(initialLocation);

      setLoading(false);

      // Start continuous tracking.
      const subscription = await watchLocation((location) => {
        setCurrentLocation(location);
      });

      setTracking(true);

      // Store the subscription for stopping.
      setSubscription(subscription);
    } catch (error) {
      console.error("GPS tracking error:", error);
      Alert.alert("GPS Error", t.locationError);
    } finally {
      setLoading(false);
    }
  }

  const [subscription, setSubscription] =
    useState<Location.LocationSubscription | null>(null);

  function handleStopTracking() {
    subscription?.remove();
    setSubscription(null);
    setTracking(false);
  }

  useEffect(() => {
    return () => {
      subscription?.remove();
    };
  }, [subscription]);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{t.location}</Text>

      {currentLocation ? (
        <View style={styles.locationCard}>
          <Text style={styles.label}>{t.latitude}</Text>
          <Text style={styles.value}>
            {currentLocation.coords.latitude.toFixed(6)}
          </Text>

          <Text style={styles.label}>{t.longitude}</Text>
          <Text style={styles.value}>
            {currentLocation.coords.longitude.toFixed(6)}
          </Text>

          <Text style={styles.label}>{t.accuracy}</Text>
          <Text style={styles.value}>
            {currentLocation.coords.accuracy != null
              ? `±${currentLocation.coords.accuracy.toFixed(1)} m`
              : "Unavailable"}
          </Text>
        </View>
      ) : (
        <Text style={styles.waiting}>{t.waitingLocation}</Text>
      )}

      {loading && <ActivityIndicator size="large" />}

      {!tracking ? (
        <TouchableOpacity
          style={styles.button}
          onPress={handleStartTracking}
          disabled={loading}
        >
          <Text style={styles.buttonText}>{t.startTracking}</Text>
        </TouchableOpacity>
      ) : (
        <TouchableOpacity
          style={styles.stopButton}
          onPress={handleStopTracking}
        >
          <Text style={styles.buttonText}>{t.stopTracking}</Text>
        </TouchableOpacity>
      )}

      <TouchableOpacity style={styles.backButton} onPress={onBack}>
        <Text style={styles.backText}>Back</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    padding: 24,
  },
  title: {
    fontSize: 26,
    fontWeight: "700",
    marginBottom: 24,
  },
  locationCard: {
    padding: 20,
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 12,
    marginBottom: 24,
  },
  label: {
    fontSize: 14,
    color: "#666",
    marginTop: 12,
  },
  value: {
    fontSize: 18,
    fontWeight: "600",
    marginTop: 4,
  },
  waiting: {
    fontSize: 16,
    marginBottom: 24,
  },
  button: {
    backgroundColor: "#2563eb",
    padding: 16,
    borderRadius: 10,
  },
  stopButton: {
    backgroundColor: "#dc2626",
    padding: 16,
    borderRadius: 10,
  },
  buttonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
    textAlign: "center",
  },
  backButton: {
    padding: 16,
    marginTop: 12,
  },
  backText: {
    textAlign: "center",
    fontSize: 16,
  },
});

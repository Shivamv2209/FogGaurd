import React from "react";
import {
  Alert,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import type { DriverProfile } from "../types/driver";
import type { TranslationStrings } from "../i18n/translations";

interface DashboardScreenProps {
  profile: DriverProfile;
  t: TranslationStrings;
  onReset: () => void;
  onStartLocation: () => void;
}

export default function DashboardScreen({
  profile,
  t,
  onReset,
  onStartLocation,
}: DashboardScreenProps) {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>{t.dashboard}</Text>

      <Text style={styles.successMessage}>
        ✓ {t.profileSaved}
      </Text>

      <Text style={styles.subtitle}>
        {t.hello}, {profile.name}!
      </Text>

      {profile.emergencyContactName && (
        <Text style={styles.text}>
          {t.emergencyContactLabel}: {profile.emergencyContactName}
        </Text>
      )}

      {profile.emergencyContactPhone && (
        <Text style={styles.text}>
          {t.phoneLabel}: {profile.emergencyContactPhone}
        </Text>
      )}

      <Text style={styles.info}>{t.OnboardMessage}</Text>

      <TouchableOpacity
        style={styles.primaryButton}
        onPress={onStartLocation}
      >
        <Text style={styles.buttonText}>{t.location}</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.secondaryButton}
        onPress={() =>
          Alert.alert(t.resetTitle, t.resetMessage, [
            { text: t.cancel, style: "cancel" },
            {
              text: t.reset,
              style: "destructive",
              onPress: onReset,
            },
          ])
        }
      >
        <Text style={styles.secondaryButtonText}>{t.edit}</Text>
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
  successMessage: {
    fontSize: 17,
    fontWeight: "600",
    marginBottom: 20,
    color: "#16803c",
  },
  subtitle: {
    fontSize: 20,
    fontWeight: "600",
    marginBottom: 16,
  },
  text: {
    fontSize: 16,
    marginTop: 8,
  },
  info: {
    fontSize: 15,
    color: "#555",
    marginTop: 24,
    lineHeight: 22,
  },
  primaryButton: {
    backgroundColor: "#2563eb",
    padding: 16,
    borderRadius: 10,
    marginTop: 24,
  },
  secondaryButton: {
    padding: 16,
    marginTop: 12,
  },
  buttonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
    textAlign: "center",
  },
  secondaryButtonText: {
    fontSize: 16,
    textAlign: "center",
  },
});

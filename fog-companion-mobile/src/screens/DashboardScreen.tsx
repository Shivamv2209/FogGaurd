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
}

export default function DashboardScreen({
  profile,
  t,
  onReset,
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

      <Text style={styles.info}>
        {t.OnboardMessage}
      </Text>

      <TouchableOpacity
        style={styles.button}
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
        <Text style={styles.buttonText}>{t.edit}</Text>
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
  button: {
    padding: 16,
    backgroundColor: "#0c64cf",
    borderRadius: 8,
    marginTop: 28,
  },
  buttonText: {
    fontSize: 17,
    fontWeight: "600",
    textAlign: "center",
    color:"white"
  },
});

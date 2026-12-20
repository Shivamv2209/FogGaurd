import React, { useEffect, useState } from "react";
import { ActivityIndicator, Alert, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import type { Language, DriverProfile } from "./src/types/driver";
import { translations } from "./src/i18n/translations";
import { profileService } from "./src/services/profileService";

import LanguageScreen from "./src/screens/LanguageScreen";
import OnboardingScreen from "./src/screens/OnboardingScreen";
import DashboardScreen from "./src/screens/DashboardScreen";
import JourneyScreen from "./src/screens/JourneyScreen";

type Screen = "language" | "onboarding" | "dashboard" | "journey";

export default function App() {
  const [screen, setScreen] = useState<Screen>("language");
  const [language, setLanguage] = useState<Language>("en");
  const [profile, setProfile] = useState<DriverProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const t = translations[language];

  useEffect(() => {
    async function loadProfile() {
      try {
        const savedProfile = await profileService.getProfile();

        if (savedProfile) {
          setProfile(savedProfile);
          setLanguage(savedProfile.language);
          setScreen("dashboard");
        }
      } catch {
        Alert.alert("Error", t.loadError);
      } finally {
        setLoading(false);
      }
    }

    loadProfile();
  }, []);

  async function saveProfile(
    name: string,
    emergencyContactName: string,
    emergencyContactPhone: string,
  ) {
    const newProfile: DriverProfile = {
      name: name.trim(),
      language,
      emergencyContactName: emergencyContactName.trim() || undefined,
      emergencyContactPhone: emergencyContactPhone.trim() || undefined,
      createdAt: new Date().toISOString(),
    };

    try {
      await profileService.saveProfile(newProfile);
      setProfile(newProfile);
      setScreen("dashboard");
    } catch {
      Alert.alert("Error", t.storageError);
      throw new Error("PROFILE_SAVE_FAILED");
    }
  }

  async function resetProfile() {
    try {
      await profileService.deleteProfile();
      setProfile(null);
      setLanguage("en");
      setScreen("language");
    } catch {
      Alert.alert("Error", "Could not reset your profile.");
    }
  }

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <ActivityIndicator size="large" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {screen === "language" && (
        <LanguageScreen
          language={language}
          t={t}
          onLanguageChange={setLanguage}
          onContinue={() => setScreen("onboarding")}
        />
      )}

      {screen === "onboarding" && (
        <OnboardingScreen t={t} onSave={saveProfile} />
      )}

      {screen === "dashboard" && profile && (
        <DashboardScreen
          profile={profile}
          t={t}
          onReset={resetProfile}
          onPlanJourney={() => setScreen("journey")}
        />
      )}
      {screen === "journey" && (
        <JourneyScreen t={t} language={language} onBack={() => setScreen("dashboard")} />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#fff",
  },
});

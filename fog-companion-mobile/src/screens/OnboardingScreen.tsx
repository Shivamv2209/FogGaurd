import React, { useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import type { TranslationStrings } from "../i18n/translations";

interface OnboardingScreenProps {
  t: TranslationStrings;
  onSave: (
    name: string,
    emergencyContactName: string,
    emergencyContactPhone: string
  ) => Promise<void>;
}

export default function OnboardingScreen({
  t,
  onSave,
}: OnboardingScreenProps) {
  const [name, setName] = useState("");
  const [contactName, setContactName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSave() {
    if (!name.trim()) {
      Alert.alert("Error", t.required);
      return;
    }

    const hasContactName = contactName.trim().length > 0;
    const hasContactPhone = contactPhone.trim().length > 0;

    if (hasContactName !== hasContactPhone) {
      Alert.alert("Error", t.contactError);
      return;
    }

    if (hasContactPhone && !/^[0-9]{10}$/.test(contactPhone.trim())) {
      Alert.alert("Error", t.phoneError);
      return;
    }

    setSaving(true);

    try {
      await onSave(name, contactName, contactPhone);
    } finally {
      setSaving(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.title}>{t.onboarding}</Text>

        <Text style={styles.label}>{t.name}</Text>
        <TextInput
          style={styles.input}
          placeholder={t.namePlaceholder}
          value={name}
          onChangeText={setName}
          autoCapitalize="words"
        />

        <Text style={styles.label}>{t.contactName}</Text>
        <TextInput
          style={styles.input}
          placeholder={t.contactNamePlaceholder}
          value={contactName}
          onChangeText={setContactName}
          autoCapitalize="words"
        />

        <Text style={styles.label}>{t.contactPhone}</Text>
        <TextInput
          style={styles.input}
          placeholder={t.contactPhonePlaceholder}
          value={contactPhone}
          onChangeText={setContactPhone}
          keyboardType="phone-pad"
          maxLength={10}
        />

        <TouchableOpacity
          style={[styles.button, saving && styles.disabledButton]}
          onPress={handleSave}
          disabled={saving}
        >
          <Text style={styles.buttonText}>
            {saving ? "Saving..." : t.save}
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 24,
  },
  title: {
    fontSize: 26,
    fontWeight: "700",
    marginBottom: 28,
  },
  label: {
    fontSize: 15,
    fontWeight: "600",
    marginBottom: 8,
    marginTop: 16,
  },
  input: {
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 8,
    padding: 14,
    fontSize: 16,
  },
  button: {
    padding: 16,
    backgroundColor: "#0c64cf",
    borderRadius: 8,
    marginTop: 28,
  },
  disabledButton: {
    opacity: 0.5,
  },
  buttonText: {
    fontSize: 17,
    fontWeight: "600",
    textAlign: "center",
    color:"white"
  },
});

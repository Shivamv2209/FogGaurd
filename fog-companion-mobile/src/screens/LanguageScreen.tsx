import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

import type { Language } from "../types/driver";
import type { TranslationStrings } from "../i18n/translations";

interface LanguageScreenProps {
  language: Language;
  t: TranslationStrings;
  onLanguageChange: (language: Language) => void;
  onContinue: () => void;
}

export default function LanguageScreen({
  language,
  t,
  onLanguageChange,
  onContinue,
}: LanguageScreenProps) {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>{t.welcome}</Text>
      <Text style={styles.subtitle}>{t.chooseLanguage}</Text>

      <TouchableOpacity
        style={styles.option}
        onPress={() => onLanguageChange("en")}
      >
        <Text style={styles.optionText}>
          {language === "en" ? "✓ " : ""}
          English
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.option}
        onPress={() => onLanguageChange("hi")}
      >
        <Text style={styles.optionText}>
          {language === "hi" ? "✓ " : ""}
          हिन्दी
        </Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.button} onPress={onContinue}>
        <Text style={styles.buttonText}>{t.continue}</Text>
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
    marginBottom: 12,
  },
  subtitle: {
    fontSize: 17,
    marginBottom: 20,
  },
  option: {
    padding: 14,
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 8,
    marginBottom: 12,
  },
  optionText: {
    fontSize: 18,
  },
  button: {
    padding: 16,
    backgroundColor: "#0c64cf",
    borderRadius: 8,
    marginTop: 16,
  },
  buttonText: {
    fontSize: 17,
    fontWeight: "600",
    textAlign: "center",
    color:"white"
  },
});

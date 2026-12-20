import * as FileSystem from "expo-file-system/legacy";

const API_URL =
  "https://hf1svwh70d.execute-api.ap-south-1.amazonaws.com/Prod/speech/synthesize";

export type SpeechLanguage = "en" | "hi";

interface SpeechResponse {
  message: string;
  language: SpeechLanguage;
  contentType: string;
  audioBase64: string;
}

// Keep generated audio in memory for the current app session.
const audioCache = new Map<string, string>();
let fileCounter = 0;

export async function getSpeechAudio(
  text: string,
  language: SpeechLanguage
): Promise<string> {
  const cacheKey = `${language}:${text}`;

  const cachedUri = audioCache.get(cacheKey);
  if (cachedUri) {
    return cachedUri;
  }

  const response = await fetch(API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ text, language }),
  });

  if (!response.ok) {
    throw new Error(`Speech API failed: HTTP ${response.status}`);
  }

  const data = (await response.json()) as SpeechResponse;

  if (!data.audioBase64) {
    throw new Error("Speech API returned empty audio.");
  }

  const directory = FileSystem.cacheDirectory;

  if (!directory) {
    throw new Error("Device cache directory is unavailable.");
  }

  const fileUri = `${directory}fogguard-${++fileCounter}.mp3`;

  await FileSystem.writeAsStringAsync(fileUri, data.audioBase64, {
    encoding: FileSystem.EncodingType.Base64,
  });

  audioCache.set(cacheKey, fileUri);

  return fileUri;
}

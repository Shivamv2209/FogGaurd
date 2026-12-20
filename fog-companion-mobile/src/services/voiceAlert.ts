import { getSpeechAudio, SpeechLanguage } from "./speechServices";
import { playAudio } from "./audioPlayer";

export type VoiceLanguage = SpeechLanguage;

const wait = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

type SpeechTask = {
  message: string;
  language: VoiceLanguage;
  repeat: boolean;
};

let speechQueue: SpeechTask[] = [];
let isProcessing = false;

async function processSpeechQueue(): Promise<void> {
  if (isProcessing) return;

  isProcessing = true;

  try {
    while (speechQueue.length > 0) {
      const task = speechQueue.shift()!;

      try {
        const uri = await getSpeechAudio(task.message, task.language);

        await playAudio(uri);

        if (task.repeat) {
          await wait(900);
          await playAudio(uri);
        }
      } catch (error) {
        console.error("Speech playback failed:", error);
      }
    }
  } finally {
    isProcessing = false;

    // Handle tasks added as processing was finishing.
    if (speechQueue.length > 0) {
      void processSpeechQueue();
    }
  }
}

function enqueueSpeech(task: SpeechTask): void {
  speechQueue.push(task);
  void processSpeechQueue();
}

export function speakJourneySummary(
  message: string,
  language: VoiceLanguage
): void {
  enqueueSpeech({
    message,
    language,
    repeat: false,
  });
}

export function speakAlertTwice(
  message: string,
  language: VoiceLanguage
): void {
  enqueueSpeech({
    message,
    language,
    repeat: true,
  });
}

export function speakNearbyPlace(
  message: string,
  language: VoiceLanguage
): void {
  enqueueSpeech({
    message,
    language,
    repeat: false,
  });
}

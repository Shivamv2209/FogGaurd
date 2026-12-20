import {
  createAudioPlayer,
  setAudioModeAsync,
} from "expo-audio";

export async function playAudio(uri: string): Promise<void> {
  await setAudioModeAsync({
    playsInSilentMode: true,
  });

  const player = createAudioPlayer({ uri });

  
  return new Promise((resolve, reject) => {
    let finished = false;

    const timeout = setTimeout(() => {
      if (finished) return;
      finished = true;
      subscription.remove();
      player.remove();
      reject(new Error("Audio playback timed out."));
    }, 60000);

    const subscription = player.addListener(
      "playbackStatusUpdate",
      (status) => {
        if (status.didJustFinish && !finished) {
          finished = true;
          clearTimeout(timeout);
          subscription.remove();
          player.remove();
          resolve();
        }
      }
    );

    player.play();
  });
}

import { readSessionPreferences } from "./session-preferences";

/** Chime and vibration, each only when it is on in this browser. */
export function playSessionSignal(moment: SessionMoment) {
  const { sound, vibration } = readSessionPreferences();
  if (vibration && "vibrate" in navigator) {
    navigator.vibrate(moment === "end" ? [60, 40, 60] : 40);
  }
  if (sound) void playChime(CHIMES[moment]);
}

async function playChime(frequencies: number[]) {
  try {
    audioContext ??= new AudioContext();
    // A browser holds sound back until the page was clicked; then there is no chime.
    if (audioContext.state === "suspended") await audioContext.resume();
    const start = audioContext.currentTime;
    for (const [index, frequency] of frequencies.entries()) {
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();
      const noteStart = start + index * 0.13;
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0, noteStart);
      gain.gain.linearRampToValueAtTime(0.07, noteStart + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, noteStart + 0.6);
      oscillator.connect(gain).connect(audioContext.destination);
      oscillator.start(noteStart);
      oscillator.stop(noteStart + 0.65);
    }
  } catch {
    // No audio device: the toast still tells it.
  }
}

const CHIMES: Record<SessionMoment, number[]> = {
  start: [659, 880],
  goal: [880, 1175, 1319],
  end: [880, 659, 523],
};
let audioContext: AudioContext | undefined;

type SessionMoment = "start" | "goal" | "end";

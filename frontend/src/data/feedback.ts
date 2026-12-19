export type FeedbackKind = 'hello' | 'saved' | 'settled' | 'undo';
export interface FeedbackPreferences {
  sound: boolean;
  haptics: boolean;
}
export const defaultFeedback: FeedbackPreferences = { sound: false, haptics: false };
let audio: AudioContext | null = null;
let lastPlayed = 0;

/** Tiny locally synthesized character chuckles. No audio downloads, microphone or speech service. */
export function playFeedback(
  kind: FeedbackKind,
  preferences: FeedbackPreferences,
  seed = 7,
): boolean {
  if (preferences.haptics && typeof navigator.vibrate === 'function')
    navigator.vibrate(kind === 'settled' ? [12, 45, 18] : 10);
  if (!preferences.sound || Date.now() - lastPlayed < 180) return false;
  const Audio = window.AudioContext;
  if (!Audio) return false;
  try {
    audio ??= new Audio();
    if (audio.state === 'suspended') void audio.resume();
    const start = audio.currentTime + 0.015;
    const base = 230 + Math.abs(seed % 5) * 34;
    const notes =
      kind === 'hello'
        ? [1, 1.12, 0.92]
        : kind === 'settled'
          ? [1, 1.25, 1.5, 2]
          : kind === 'undo'
            ? [1.2, 0.9]
            : [1, 1.35];
    notes.forEach((ratio, index) => {
      const oscillator = audio!.createOscillator(),
        filter = audio!.createBiquadFilter(),
        gain = audio!.createGain();
      const time = start + index * 0.09;
      oscillator.type = kind === 'hello' ? 'triangle' : 'sine';
      oscillator.frequency.setValueAtTime(base * ratio, time);
      oscillator.frequency.exponentialRampToValueAtTime(base * ratio * 0.78, time + 0.085);
      filter.type = 'bandpass';
      filter.frequency.value = 1100 + (seed % 3) * 220;
      filter.Q.value = 0.65;
      gain.gain.setValueAtTime(0, time);
      gain.gain.linearRampToValueAtTime(0.11, time + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.085);
      oscillator.connect(filter);
      filter.connect(gain);
      gain.connect(audio!.destination);
      oscillator.start(time);
      oscillator.stop(time + 0.095);
      oscillator.onended = () => {
        oscillator.disconnect();
        filter.disconnect();
        gain.disconnect();
      };
    });
    lastPlayed = Date.now();
    return true;
  } catch {
    return false; /* Sound is optional; a blocked audio device must not block a financial action. */
  }
}

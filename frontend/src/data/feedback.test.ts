// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { playFeedback, defaultFeedback } from './feedback';
afterEach(() => vi.restoreAllMocks());
it('does not create audio or vibrate when feedback is disabled', () => {
  const audio = vi.fn();
  Object.defineProperty(window, 'AudioContext', { configurable: true, value: audio });
  const vibrate = vi.fn();
  Object.defineProperty(navigator, 'vibrate', { configurable: true, value: vibrate });
  expect(playFeedback('hello', defaultFeedback)).toBe(false);
  expect(audio).not.toHaveBeenCalled();
  expect(vibrate).not.toHaveBeenCalled();
});
it('keeps unsupported audio and haptics from blocking the action', () => {
  Object.defineProperty(window, 'AudioContext', { configurable: true, value: undefined });
  Object.defineProperty(navigator, 'vibrate', { configurable: true, value: undefined });
  expect(playFeedback('settled', { sound: true, haptics: true })).toBe(false);
});

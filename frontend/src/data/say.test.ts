import { expect, it } from 'vitest';
import { sayIt } from './say';

it('says the answers of the server in Roman Urdu and leaves the rest alone', () => {
  expect(sayIt('Incorrect email or password.')).toBe('Email ya password ghalat hai.');
  expect(sayIt('The password didn’t match. Your account has not been deleted.')).toMatch(
    /Account waisa hi/,
  );
  expect(sayIt('Cloud records are temporarily unavailable. Your device copy is kept.')).toMatch(
    /Cloud abhi/,
  );
  expect(sayIt('This copy is not valid JSON. Its original contents have been kept.')).toMatch(
    /nahi khuli/,
  );
  expect(sayIt('An entry has an unknown kind.')).toMatch(/koi ghalti/);
  expect(sayIt('Tareekh chuno.')).toBe('Tareekh chuno.');
});

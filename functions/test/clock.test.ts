import { describe, expect, it } from 'vitest';
import { clockToSec, withSeconds } from '../src/clock';

describe('clockToSec', () => {
  it('reads minutes:seconds, hours, plain numbers, and rejects the rest', () => {
    expect(clockToSec('1:12')).toBe(72);
    expect(clockToSec('01:05')).toBe(65);
    expect(clockToSec('1:02:03')).toBe(3723);
    expect(clockToSec(' 5:43 ')).toBe(343);
    expect(clockToSec('72')).toBe(72);
    expect(clockToSec(72)).toBe(72);
    expect(clockToSec('abc')).toBeNaN();
    expect(clockToSec(undefined)).toBeNaN();
  });
});

describe('withSeconds', () => {
  it('converts duration and each step, keeps other fields, and accepts the old seconds shape', () => {
    expect(withSeconds({ isCooking: true, duration: '1:00', dishName: 'x', steps: [{ text: 'a', start: '0:05', end: '0:20' }] })).toEqual({
      isCooking: true,
      dishName: 'x',
      durationSec: 60,
      steps: [{ text: 'a', startSec: 5, endSec: 20 }],
    });
    const old = { durationSec: 60, steps: [{ text: 'a', startSec: 5, endSec: 20 }] };
    expect(withSeconds(old)).toEqual(old);
    expect(withSeconds('not an object')).toBe('not an object');
  });
});

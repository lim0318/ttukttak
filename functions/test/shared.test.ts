import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { config } from '../src/config';

const SHARED = ['prompt.ts', 'recipe.ts', 'ingredientDict.ts', 'category.ts'];

describe('shared copies', () => {
  for (const name of SHARED)
    it(`${name} matches app/src/shared`, () => {
      const app = readFileSync(new URL(`../../app/src/shared/${name}`, import.meta.url), 'utf8');
      const copy = readFileSync(new URL(`../src/shared/${name}`, import.meta.url), 'utf8');
      expect(copy).toBe(app);
    });
});

describe('config', () => {
  it('has the agreed limits', () => {
    expect(config.monthlyCapKrw).toBe(10000);
    expect(config.newPerUserPerDay).toBe(3);
    expect(config.attemptsPerUserPerDay).toBe(6);
    expect(config.failsPerVideoPerDay).toBe(3);
    expect(config.maxDurationSec).toBe(1800);
    expect(config.dailyCapKrw).toBeLessThanOrEqual(config.monthlyCapKrw);
  });
});

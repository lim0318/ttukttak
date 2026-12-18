import { describe, expect, it } from 'vitest';
import { normalizeIngredient, normalizeName } from '../src/normalize';

describe('normalizeName', () => {
  it('moves prep words out of the name', () => {
    expect(normalizeName('다진 마늘')).toBe('마늘');
    expect(normalizeName('편썬 마늘')).toBe('마늘');
    expect(normalizeName('송송썬 대파')).toBe('대파');
  });
  it('keeps dictionary names whole', () => {
    expect(normalizeName('통후추')).toBe('통후추');
    expect(normalizeName('생크림')).toBe('생크림');
    expect(normalizeName('간장')).toBe('간장');
  });
  it('uses the dictionary canonical name for aliases', () => {
    expect(normalizeName('깐마늘')).toBe('마늘');
    expect(normalizeName('후춧가루')).toBe(normalizeName('후추'));
  });
  it('never returns an empty name', () => {
    expect(normalizeName('(약간)')).toBe('(약간)');
    expect(normalizeIngredient({ name: '(선택)' }).name).toBe('(선택)');
  });
  it('leaves unknown names alone', () => {
    expect(normalizeName('별난재료')).toBe('별난재료');
  });
});

describe('normalizeIngredient', () => {
  it('puts the prep into the amount in parentheses', () => {
    expect(normalizeIngredient({ name: '다진 마늘', amount: '2큰술' })).toEqual({ name: '마늘', amount: '2큰술 (다진 것)' });
    expect(normalizeIngredient({ name: '다진 마늘' })).toEqual({ name: '마늘', amount: '(다진 것)' });
  });
  it('does not add a second parenthesis when the amount already has one', () => {
    expect(normalizeIngredient({ name: '다진 마늘', amount: '2큰술 (넉넉히)' })).toEqual({ name: '마늘', amount: '2큰술 (넉넉히)' });
  });
  it('keeps dish and untouched fields', () => {
    expect(normalizeIngredient({ dish: '국', name: '양파', amount: '1개' })).toEqual({ dish: '국', name: '양파', amount: '1개' });
  });
});

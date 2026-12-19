import { describe, expect, it } from 'vitest';
import { config } from '../src/config';
import { MemoryStore } from '../src/store';
import { cancelReservation, recordFailure, refundNews, reserve, settle } from '../src/usage';

const DAY = 24 * 3600 * 1000;
// 한국 시간 2026-12-18 12:00
const NOON = Date.UTC(2026, 11, 18, 3, 0, 0);
const base = { uid: 'u1', videoId: 'AAAAAAAAAAA', now: NOON };
const spent = async (s: MemoryStore, key = 'spend/day_2026-12-18') => (await s.get<{ krw: number }>(key))?.krw ?? 0;

describe('reserve', () => {
  it('allows a fresh user and holds an estimated cost', async () => {
    const s = new MemoryStore();
    expect(await reserve(s, base)).toEqual({ ok: true });
    expect(await spent(s)).toBe(config.reserveKrw);
    expect(await spent(s, 'spend/month_2026-12')).toBe(config.reserveKrw);
  });

  it('blocks the 4th new analysis in a day, returns the held cost, and frees it the next day', async () => {
    const s = new MemoryStore();
    for (let i = 0; i < 3; i++) await reserve(s, base);
    const held = await spent(s);
    expect(await reserve(s, base)).toEqual({ ok: false, reason: 'daily_limit' });
    expect(await spent(s)).toBe(held);
    expect(await reserve(s, { ...base, now: NOON + DAY })).toEqual({ ok: true });
  });

  it('lets an admin go past the per-user and per-video limits, but not the spend cap', async () => {
    const s = new MemoryStore();
    const a = { ...base, admin: true };
    for (let i = 0; i < 3; i++) await recordFailure(s, a);
    for (let i = 0; i < 8; i++) expect(await reserve(s, a)).toEqual({ ok: true });
    expect(await reserve(s, base)).toEqual({ ok: false, reason: 'video_failed_today' });
    expect(await reserve(s, { ...base, videoId: 'BBBBBBBBBBB' })).toEqual({ ok: true });
    const tight = new MemoryStore();
    await tight.set('spend/day_2026-12-18', { krw: config.dailyCapKrw });
    expect(await reserve(tight, a)).toEqual({ ok: false, reason: 'budget' });
  });

  it('resets at midnight Korean time, not UTC', async () => {
    const s = new MemoryStore();
    const late = Date.UTC(2026, 11, 18, 14, 59);
    for (let i = 0; i < 3; i++) await reserve(s, { ...base, now: late });
    expect((await reserve(s, { ...base, now: late })).ok).toBe(false);
    expect((await reserve(s, { ...base, now: Date.UTC(2026, 11, 18, 15, 1) })).ok).toBe(true);
  });

  it('blocks the 7th attempt even when no analysis was kept', async () => {
    const s = new MemoryStore();
    for (let i = 0; i < 6; i++) {
      await reserve(s, base);
      await settle(s, { now: NOON, inputTokens: 0, outputTokens: 0 });
      await refundNews(s, base);
    }
    expect(await reserve(s, base)).toEqual({ ok: false, reason: 'attempt_limit' });
  });

  it('blocks a video after 3 failures that day, but not other videos', async () => {
    const s = new MemoryStore();
    for (let i = 0; i < 3; i++) await recordFailure(s, base);
    expect(await reserve(s, base)).toEqual({ ok: false, reason: 'video_failed_today' });
    expect(await reserve(s, { ...base, videoId: 'BBBBBBBBBBB' })).toEqual({ ok: true });
  });

  it('keeps users apart', async () => {
    const s = new MemoryStore();
    for (let i = 0; i < 3; i++) await reserve(s, base);
    expect(await reserve(s, { ...base, uid: 'u2' })).toEqual({ ok: true });
  });

  it('lets only 3 of many simultaneous requests from one user through', async () => {
    const s = new MemoryStore();
    const all = await Promise.all(Array.from({ length: 12 }, () => reserve(s, base)));
    expect(all.filter(r => r.ok)).toHaveLength(3);
    expect(await spent(s)).toBe(3 * config.reserveKrw);
  });

  it('holds at most the daily cap in total across simultaneous requests', async () => {
    const s = new MemoryStore();
    const all = await Promise.all(Array.from({ length: 20 }, (_, i) => reserve(s, { ...base, uid: 'u' + i, videoId: 'V' + String(i).padStart(10, '0') })));
    expect(all.filter(r => r.ok)).toHaveLength(Math.floor(config.dailyCapKrw / config.reserveKrw));
    expect(all.find(r => !r.ok)).toEqual({ ok: false, reason: 'budget' });
    expect(await spent(s)).toBeLessThanOrEqual(config.dailyCapKrw);
  });

  it("blocks when this month's cap is reached and undoes the day's hold", async () => {
    const s = new MemoryStore();
    await s.set('spend/month_2026-12', { krw: config.monthlyCapKrw - config.reserveKrw + 1 });
    expect(await reserve(s, base)).toEqual({ ok: false, reason: 'budget' });
    expect(await spent(s)).toBe(0);
    expect((await reserve(s, { ...base, now: Date.UTC(2027, 0, 2, 3) })).ok).toBe(true);
  });
});

describe('settle and refunds', () => {
  it('replaces the held cost with the real cost from tokens', async () => {
    const s = new MemoryStore();
    await reserve(s, base);
    await settle(s, { now: NOON, inputTokens: 1_000_000, outputTokens: 0 });
    expect(await spent(s)).toBeCloseTo(config.price.inputPerMTokKrw);
    expect(await spent(s, 'spend/month_2026-12')).toBeCloseTo(config.price.inputPerMTokKrw);
  });

  it('never goes below zero', async () => {
    const s = new MemoryStore();
    await reserve(s, base);
    await settle(s, { now: NOON, inputTokens: 0, outputTokens: 0 });
    expect(await spent(s)).toBe(0);
  });

  it('cancelReservation gives back the attempt, the slot and the held cost', async () => {
    const s = new MemoryStore();
    await reserve(s, base);
    await cancelReservation(s, base);
    expect(await spent(s)).toBe(0);
    expect(await s.get('usage/u1_2026-12-18')).toEqual({ attempts: 0, news: 0 });
  });

  it('refundNews gives back only the daily slot', async () => {
    const s = new MemoryStore();
    await reserve(s, base);
    await refundNews(s, base);
    expect(await s.get('usage/u1_2026-12-18')).toEqual({ attempts: 1, news: 0 });
  });
});

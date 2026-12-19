import { describe, expect, it } from 'vitest';
import { clampTimes } from '../src/analyze';
import { adminCorrections, adminDetail, adminEdit, adminImport, adminQueue, adminRemove, adminStats, adminVerify } from '../src/admin';
import { handleAdmin } from '../src/handlers';
import { MemoryStore } from '../src/store';
import { getVideo, newVideo, putVideo } from '../src/videos';

const mk = (videoId: string, extra: object = {}) => ({
  ...newVideo({
    videoId,
    status: 'ok',
    recipe: { durationSec: 60, ingredients: [{ name: '두부', amount: '1모' }, { name: '고수씨앗' }], steps: [{ text: '굽는다', ingredients: [], startSec: 0, endSec: 9 }], dishName: '두부구이' },
    title: 't',
    channel: 'c',
    now: 1,
  }),
  ...extra,
});

const recipeJson = (id: string, extra = '') =>
  JSON.stringify({ videoId: id, isCooking: true, durationSec: 30, dishName: '두부구이', category: '구이·볶음', cuisine: '한식', ingredients: [{ name: '두부', amount: '1모' }], steps: [{ text: '굽는다', details: [], ingredients: ['두부'], startSec: 0, endSec: 20 }], ...JSON.parse(extra || '{}') });
const oembed = async () => ({ status: 'ok' as const, title: '두부 영상', channel: '채널' });

describe('corrections', () => {
  const edited = (steps: { text: string }[]) => ({ steps: steps.map((s, n) => ({ ...s, ingredients: [], startSec: n * 10, endSec: n * 10 + 9 })) });
  it('keeps the first result once, follows later edits, and remembers a plain verify', async () => {
    const s = new MemoryStore();
    await putVideo(s, mk('AAAAAAAAAAA'));
    const first = (await getVideo(s, 'AAAAAAAAAAA'))!.recipe!;
    await adminEdit(s, 'AAAAAAAAAAA', edited([{ text: '굽는다 1' }]), 100);
    await adminEdit(s, 'AAAAAAAAAAA', edited([{ text: '굽는다 2' }]), 200);
    await adminVerify(s, 'AAAAAAAAAAA', true, 300);
    const c = (await adminCorrections(s))[0];
    expect(c.original).toEqual(first);
    expect(c.final.steps[0].text).toBe('굽는다 2');
    expect([c.editCount, c.firstEditAt, c.lastEditAt, c.verifiedAt]).toEqual([2, 100, 200, 300]);

    await putVideo(s, mk('BBBBBBBBBBB'));
    await adminVerify(s, 'BBBBBBBBBBB', true, 400);
    const plain = (await adminCorrections(s)).find(x => x.videoId === 'BBBBBBBBBBB')!;
    expect([plain.editCount, plain.verifiedAt]).toEqual([0, 400]);
    expect(plain.original).toEqual(plain.final);
  });

  it('starts over when the video was analysed again', async () => {
    const s = new MemoryStore();
    await putVideo(s, mk('AAAAAAAAAAA'));
    await adminEdit(s, 'AAAAAAAAAAA', edited([{ text: '옛것' }]), 100);
    await putVideo(s, { ...mk('AAAAAAAAAAA'), createdAt: 999 });
    await adminEdit(s, 'AAAAAAAAAAA', edited([{ text: '새것' }]), 200);
    const c = (await adminCorrections(s))[0];
    expect(c.editCount).toBe(1);
    expect(c.original.steps[0].text).toBe('굽는다');
  });
});

describe('clampTimes', () => {
  const st = (a: number, b: number) => ({ startSec: a, endSec: b });
  it('keeps good times, including long steps, and pulls times past the video end back inside it', () => {
    expect(clampTimes([st(39, 53), st(137, 343)], 344)).toEqual([st(39, 53), st(137, 343)]);
    expect(clampTimes([st(300, 350), st(400, 420)], 344)).toEqual([st(300, 344), st(343, 344)]);
  });
});

describe('adminImport', () => {
  it('imports several videos from one pasted text, as verified, skipping fences and chatter', async () => {
    const s = new MemoryStore();
    const text = '네, 정리했어요.\n```json\n' + recipeJson('AAAAAAAAAAA') + '\n```\n두 번째:\n```json\n' + recipeJson('BBBBBBBBBBB') + '\n```';
    const r = await adminImport(s, { oembed, now: 5 }, text);
    expect(r.map(x => [x.videoId, x.result])).toEqual([['AAAAAAAAAAA', 'ok'], ['BBBBBBBBBBB', 'ok']]);
    const v = await getVideo(s, 'AAAAAAAAAAA');
    expect(v).toMatchObject({ verified: true, title: '두부 영상', channel: '채널', status: 'ok' });
  });

  it('reports each failure separately and does not overwrite an existing recipe', async () => {
    const s = new MemoryStore();
    await putVideo(s, mk('AAAAAAAAAAA'));
    const text = [recipeJson('AAAAAAAAAAA'), recipeJson('BBBBBBBBBBB', '{"steps":[]}'), '{ 깨진', recipeJson('CCCCCCCCCCC', '{"isCooking":false}')].join('\n');
    const r = await adminImport(s, { oembed, now: 5 }, text);
    expect(r.map(x => x.result)).toEqual(['exists', 'invalid', 'invalid', 'not_cooking']);
  });

  it('uses the typed video id when a single JSON has none, and stretches a too-short duration', async () => {
    const s = new MemoryStore();
    const one = JSON.stringify({ ...JSON.parse(recipeJson('x')), videoId: undefined, durationSec: 5 });
    expect(await adminImport(s, { oembed, now: 5 }, one, 'DDDDDDDDDDD')).toEqual([{ videoId: 'DDDDDDDDDDD', result: 'ok' }]);
    expect((await getVideo(s, 'DDDDDDDDDDD'))!.recipe!.durationSec).toBe(20);
  });
});

describe('admin', () => {
  it('lists cooking videos: unverified first, reported first, then by rating and saves; verified last', async () => {
    const s = new MemoryStore();
    await putVideo(s, mk('AAAAAAAAAAA', { saves: 50 }));
    await putVideo(s, mk('BBBBBBBBBBB', { reports: 1 }));
    await putVideo(s, mk('CCCCCCCCCCC', { verified: true }));
    await putVideo(s, { ...mk('DDDDDDDDDDD'), status: 'not_cooking' });
    expect((await adminQueue(s)).map(i => i.videoId)).toEqual(['BBBBBBBBBBB', 'AAAAAAAAAAA', 'CCCCCCCCCCC']);
  });

  it('shows reasons only for that video', async () => {
    const s = new MemoryStore();
    await putVideo(s, mk('AAAAAAAAAAA', { reports: 1 }));
    await s.set('reports/AAAAAAAAAAA_u1_2026-12-18', { videoId: 'AAAAAAAAAAA', reason: '분량이 달라요', at: 1 });
    await s.set('reports/BBBBBBBBBBB_u1_2026-12-18', { videoId: 'BBBBBBBBBBB', reason: '다른 영상', at: 1 });
    expect((await adminDetail(s, 'AAAAAAAAAAA'))!.reports).toEqual(['분량이 달라요']);
    expect(await adminDetail(s, 'ZZZZZZZZZZZ')).toBeUndefined();
  });

  it('verifies (clearing reports) and unverifies', async () => {
    const s = new MemoryStore();
    await putVideo(s, mk('AAAAAAAAAAA', { reports: 2 }));
    await adminVerify(s, 'AAAAAAAAAAA', true);
    expect(await getVideo(s, 'AAAAAAAAAAA')).toMatchObject({ verified: true, reports: 0 });
    await adminVerify(s, 'AAAAAAAAAAA', false);
    expect((await getVideo(s, 'AAAAAAAAAAA'))!.verified).toBe(false);
    expect(await adminVerify(s, 'ZZZZZZZZZZZ', true)).toBe(false);
  });

  it('edits only with a valid recipe and removes', async () => {
    const s = new MemoryStore();
    await putVideo(s, mk('AAAAAAAAAAA'));
    expect(await adminEdit(s, 'AAAAAAAAAAA', { dishName: '두부조림', ingredients: [{ name: '두부', amount: '2모' }] })).toBe('ok');
    expect((await getVideo(s, 'AAAAAAAAAAA'))!.recipe).toMatchObject({ dishName: '두부조림', ingredients: [{ name: '두부', amount: '2모' }] });
    expect(await adminEdit(s, 'AAAAAAAAAAA', { ingredients: [{ name: '' }] })).toBe('invalid');
    expect((await getVideo(s, 'AAAAAAAAAAA'))!.recipe!.dishName).toBe('두부조림');
    expect(await adminRemove(s, 'AAAAAAAAAAA')).toBe(true);
    expect(await getVideo(s, 'AAAAAAAAAAA')).toBeUndefined();
  });

  it('reports spend and ingredients missing from the dictionary', async () => {
    const s = new MemoryStore();
    await putVideo(s, mk('AAAAAAAAAAA', { saves: 3 }));
    const st = await adminStats(s, Date.UTC(2026, 11, 18, 3));
    expect(st).toMatchObject({ videos: 1, saves: 3, dayKrw: 0 });
    expect(st.unknownIngredients).toContain('고수씨앗');
    expect(st.unknownIngredients).not.toContain('두부');
  });
});

describe('handleAdmin', () => {
  const run = async () => 'done';
  it('lets anyone ask who they are, and nothing else unless listed', async () => {
    expect(await handleAdmin({ admins: ['boss'], run }, 'u1', { action: 'whoami' })).toEqual({ ok: true, admin: false, uid: 'u1' });
    expect(await handleAdmin({ admins: ['boss'], run }, 'boss', { action: 'whoami' })).toEqual({ ok: true, admin: true, uid: 'boss' });
    expect(await handleAdmin({ admins: ['boss'], run }, 'u1', { action: 'queue' })).toEqual({ ok: false, code: 'forbidden' });
    expect(await handleAdmin({ admins: ['boss'], run }, undefined, { action: 'queue' })).toEqual({ ok: false, code: 'unauthenticated' });
    expect(await handleAdmin({ admins: [], run }, 'u1', { action: 'queue' })).toEqual({ ok: false, code: 'forbidden' });
    expect(await handleAdmin({ admins: ['boss'], run }, 'boss', { action: 'queue' })).toEqual({ ok: true, result: 'done' });
  });
});

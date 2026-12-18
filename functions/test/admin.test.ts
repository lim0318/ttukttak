import { describe, expect, it } from 'vitest';
import { adminDetail, adminEdit, adminQueue, adminRemove, adminStats, adminVerify } from '../src/admin';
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

describe('admin', () => {
  it('queues unverified cooking videos, reported first, then by rating and saves', async () => {
    const s = new MemoryStore();
    await putVideo(s, mk('AAAAAAAAAAA', { saves: 50 }));
    await putVideo(s, mk('BBBBBBBBBBB', { reports: 1 }));
    await putVideo(s, mk('CCCCCCCCCCC', { verified: true }));
    await putVideo(s, { ...mk('DDDDDDDDDDD'), status: 'not_cooking' });
    expect((await adminQueue(s)).map(i => i.videoId)).toEqual(['BBBBBBBBBBB', 'AAAAAAAAAAA']);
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

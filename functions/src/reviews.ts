import type { Store } from './store';
import { getVideo } from './videos';

/** 신고한 사람이 이만큼 모이면 후기를 감춘다. */
const HIDE_AT = 3;
const LIMIT = 200;
const NO_NAME = '요리사';

type ReviewDoc = { id: string; uid: string; videoId: string; stars: number; text: string; createdAt: number; reporters?: string[] };
/** gender 와 birth 는 분석용이다. 어떤 응답에도 싣지 않는다. */
type ProfileDoc = { name: string; gender?: string; birth?: string };

const VIDEO_ID = /^[\w-]{11}$/;
const REVIEW_ID = /^[a-z0-9-]{1,40}$/;
const UID = /^[\w-]{1,128}$/;
const invalid = { ok: false, code: 'invalid' } as const;
const match = (v: unknown, re: RegExp): v is string => typeof v === 'string' && re.test(v);
const path = (uid: string, id: string) => `reviews/${uid}_${id}`;
const shown = (r: ReviewDoc) => (r.reporters?.length ?? 0) < HIDE_AT;
const nameOf = async (store: Store, uid: string) => (await store.get<ProfileDoc>(`profiles/${uid}`))?.name || NO_NAME;
const newest = (list: ReviewDoc[]) => list.filter(shown).sort((a, b) => b.createdAt - a.createdAt);
const open = ({ reporters: _, ...r }: ReviewDoc) => r;

/** 만 나이. 없는 날짜면 null 이다. */
function age(birth: string, now: number): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birth);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(y, mo - 1, d));
  if (y < 1900 || date.getTime() > now || date.getUTCMonth() !== mo - 1 || date.getUTCDate() !== d) return null;
  const today = new Date(now + 9 * 3_600_000);
  const before = today.getUTCMonth() + 1 < mo || (today.getUTCMonth() + 1 === mo && today.getUTCDate() < d);
  return today.getUTCFullYear() - y - (before ? 1 : 0);
}

/** 후기 올리기·지우기·보기·신고와 프로필 저장 */
export async function handleReviews(store: Store, uid: string | undefined, data: unknown, now = Date.now()) {
  if (!uid) return { ok: false, code: 'unauthenticated' } as const;
  const d = (data ?? {}) as Record<string, unknown>;
  switch (d.action) {
    case 'put': {
      const { id, videoId, stars, text, createdAt } = d;
      if (!match(id, REVIEW_ID) || !match(videoId, VIDEO_ID) || typeof stars !== 'number' || !Number.isInteger(stars) || stars < 1 || stars > 5) return invalid;
      if (typeof text !== 'string' || text.length > 500 || typeof createdAt !== 'number' || !Number.isFinite(createdAt)) return invalid;
      if (!(await getVideo(store, videoId))) return { ok: false, code: 'unknown_video' } as const;
      // 고쳐도 받은 신고는 남는다.
      await store.update<ReviewDoc>(path(uid, id), cur => ({ ...cur, id, uid, videoId, stars, text: text.trim(), createdAt: Math.min(createdAt, now) }));
      return { ok: true } as const;
    }
    case 'remove': {
      if (!match(d.id, REVIEW_ID)) return invalid;
      await store.delete(path(uid, d.id));
      return { ok: true } as const;
    }
    case 'video': {
      if (!match(d.videoId, VIDEO_ID)) return invalid;
      const list = newest(await store.where<ReviewDoc>('reviews', 'videoId', d.videoId, LIMIT));
      const names = new Map(await Promise.all([...new Set(list.map(r => r.uid))].map(async u => [u, await nameOf(store, u)] as const)));
      return { ok: true, items: list.map(r => ({ ...open(r), name: names.get(r.uid)! })) } as const;
    }
    case 'user': {
      if (!match(d.uid, UID)) return invalid;
      const list = newest(await store.where<ReviewDoc>('reviews', 'uid', d.uid, LIMIT));
      const items = await Promise.all(
        list.map(async r => {
          const v = await getVideo(store, r.videoId);
          return { ...open(r), dish: v?.recipe?.dishName || v?.title || '' };
        }),
      );
      return { ok: true, name: await nameOf(store, d.uid), items } as const;
    }
    case 'report': {
      if (!match(d.uid, UID) || !match(d.id, REVIEW_ID)) return invalid;
      const at = path(d.uid, d.id);
      if (await store.get(at))
        await store.update<ReviewDoc>(at, cur => ({ ...cur!, reporters: [...new Set([...(cur!.reporters ?? []), uid])] }));
      return { ok: true } as const;
    }
    case 'profile': {
      const { name, gender, birth } = d;
      if (typeof name !== 'string' || name.trim().length > 20) return invalid;
      if (gender !== undefined && gender !== 'female' && gender !== 'male') return invalid;
      if (birth !== undefined) {
        const years = typeof birth === 'string' ? age(birth, now) : null;
        if (years === null) return invalid;
        if (years < 14) return { ok: false, code: 'too_young' } as const;
      }
      await store.set(`profiles/${uid}`, { name: name.trim(), ...(gender ? { gender } : {}), ...(birth ? { birth } : {}) });
      return { ok: true } as const;
    }
    default:
      return invalid;
  }
}

import { sendProfile, sendRating, sendReview } from '../api/community';
import { getSettings, setSetting } from '../db/meta';
import type { Db } from '../db/recipes';

// 보낼 별점·후기·프로필을 휴대폰에 적어 두고 보낸다. 인터넷이 끊겨 못 보낸 것은 다음에 다시 보낸다.
let turn: Promise<unknown> = Promise.resolve();

async function sendReviews(db: Db): Promise<void> {
  const rows = await db.getAllAsync<{ id: string; videoId: string; stars: number; text: string; createdAt: number }>('SELECT * FROM review_queue');
  for (const r of rows) {
    if (!(await sendReview(r))) continue;
    await db.runAsync('DELETE FROM review_queue WHERE id = ? AND stars = ? AND text = ?', r.id, r.stars, r.text);
  }
}

async function sendMe(db: Db): Promise<void> {
  const { profileDirty, name, gender, birth } = await getSettings(db);
  if (profileDirty && (await sendProfile({ name, gender, birth }))) await setSetting(db, 'profileDirty', false);
}

async function send(db: Db): Promise<void> {
  await sendMe(db);
  await sendReviews(db);
  const rows = await db.getAllAsync<{ videoId: string; stars: number }>('SELECT videoId, stars FROM rating_queue');
  for (const { videoId, stars } of rows) {
    if ((await sendRating(videoId, stars)) === false) continue;
    // 보내는 사이에 새 별점이 적혔으면 남긴다.
    await db.runAsync('DELETE FROM rating_queue WHERE videoId = ? AND stars = ?', videoId, stars);
  }
}

/** 적어 둔 것을 보낸다. 겹쳐 불러도 하나씩 차례로 보내 순서가 뒤바뀌지 않는다. 실패는 조용히 넘긴다. */
export function flushRatings(db: Db): Promise<void> {
  const next = turn.then(() => send(db)).catch(() => {});
  turn = next;
  return next;
}

export async function queueRating(db: Db, videoId: string, stars: number): Promise<void> {
  await db.runAsync('INSERT OR REPLACE INTO rating_queue (videoId, stars) VALUES (?, ?)', videoId, stars);
  await flushRatings(db);
}

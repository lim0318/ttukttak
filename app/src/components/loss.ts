import { plannedDays } from '../db/plan';
import type { Db } from '../db/recipes';
import { listReviews } from '../db/reviews';
import { planDays } from '../shared/week';

/** 레시피를 지우면 함께 없어지는 후기 수와, 이번 주부터 메뉴에 넣은 날 수 */
export async function lossOf(db: Db, videoId: string): Promise<{ reviews: number; days: number }> {
  const [reviews, days] = await Promise.all([listReviews(db, videoId), plannedDays(db, videoId)]);
  const from = planDays(new Date())[0];
  return { reviews: reviews.length, days: days.filter(d => d >= from).length };
}

/** 함께 없어지는 것을 한 문장으로. 없으면 ''. */
export function lossText(edited: boolean, reviews: number, days: number): string {
  const lost = [edited ? '수정 내용' : '', reviews ? `후기 ${reviews}개` : '', days ? `메뉴 ${days}일` : ''].filter(Boolean);
  return lost.length ? `${lost.join(', ')}도 삭제돼요.` : '';
}

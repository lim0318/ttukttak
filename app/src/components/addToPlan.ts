import { router } from 'expo-router';
import { listCooked } from '../db/cooked';
import { addPlan, plannedDays } from '../db/plan';
import type { Db } from '../db/recipes';
import type { Recipe } from '../shared/recipe';
import { toDay } from '../shared/week';
import { displayName } from '../shared/title';
import { showDays, showSnack } from './dialogs';

// 레시피 ⋯ 메뉴와 홈 카드 길게 누름 메뉴의 "메뉴에 넣기". 요일을 고르면 넣고, 스낵바에서 메뉴 탭으로 갈 수 있다.
export async function openAddToPlan(db: Db, recipe: Recipe): Promise<void> {
  const marked = await plannedDays(db, recipe.videoId);
  showDays({
    title: '캘린더에 넣기',
    subtitle: displayName(recipe),
    marked,
    onConfirm: async days => {
      // 오늘 이미 만든 요리는 '완료'로 보이므로 오늘 계획은 넣지 않는다.
      const today = toDay(new Date());
      const made = days.includes(today) && (await listCooked(db)).some(c => c.day === today && c.videoId === recipe.videoId);
      const rest = made ? days.filter(d => d !== today) : days;
      if (rest.length === 0) return showSnack('오늘 이미 만든 요리예요');
      await addPlan(db, rest, recipe.videoId);
      showSnack('캘린더에 넣었어요', { label: '보기', onPress: () => router.navigate('/menu') });
    },
  });
}

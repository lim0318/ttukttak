import { router } from 'expo-router';
import { addPlan, plannedDays } from '../db/plan';
import type { Db } from '../db/recipes';
import type { Recipe } from '../shared/recipe';
import { displayName } from '../shared/title';
import { dayLabel } from '../shared/week';
import { showDays, showSnack } from './dialogs';

// 레시피 ⋯ 메뉴와 홈 카드 길게 누름 메뉴의 "메뉴에 넣기". 요일을 고르면 넣고, 스낵바에서 메뉴 탭으로 갈 수 있다.
export async function openAddToPlan(db: Db, recipe: Recipe): Promise<void> {
  const marked = await plannedDays(db, recipe.videoId);
  showDays({
    title: '메뉴에 넣기',
    subtitle: displayName(recipe),
    marked,
    onConfirm: async days => {
      await addPlan(db, days, recipe.videoId);
      showSnack(`${days.map(d => dayLabel(d).replace(' ', '')).join(', ')}에 넣었어요`, { label: '메뉴', onPress: () => router.navigate('/menu') });
    },
  });
}

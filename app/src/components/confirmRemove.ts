import { deleteRecipe, type Db } from '../db/recipes';
import { listReviews } from '../db/reviews';
import { isEdited } from '../shared/edits';
import { showConfirm } from './dialogs';
import type { Recipe } from '../shared/recipe';

/** 인기 요리에서 담은 레시피를 내 레시피에서 뺀다. 고친 내용이나 후기가 있으면 먼저 묻는다. */
export async function confirmRemove(db: Db, recipe: Recipe, after: () => void): Promise<void> {
  const remove = () => deleteRecipe(db, recipe.videoId).then(after);
  const edited = isEdited(recipe);
  const reviewed = (await listReviews(db, recipe.videoId)).length > 0;
  if (!edited && !reviewed) return remove();
  const lost = edited && reviewed ? '수정한 내용과 후기가' : edited ? '수정한 내용이' : '후기가';
  showConfirm({
    icon: 'trash',
    title: '내 레시피에서 뺄까요?',
    message: `${lost} 사라져요. 인기 요리에서는 다시 볼 수 있어요.`,
    confirmLabel: '빼기',
    danger: true,
    onConfirm: remove,
  });
}

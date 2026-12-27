import { deleteRecipe, restoreRecipe, snapshotRecipe, type Db } from '../db/recipes';
import { recipesChanged } from '../flow/recipesChanged';
import { isEdited } from '../shared/edits';
import { showConfirm, showSnack } from './dialogs';
import { lossOf, lossText } from './loss';
import type { Recipe } from '../shared/recipe';

/**
 * 인기 요리에서 담은 레시피를 내 레시피에서 뺀다. 고친 내용이나 후기가 있으면 먼저 묻고,
 * 없으면 바로 빼되 되돌릴 수 있게 한다. after 는 뺀 뒤에, undone 은 되돌린 뒤에 부른다.
 */
export async function confirmRemove(db: Db, recipe: Recipe, after: () => void, undone?: () => void): Promise<void> {
  const edited = isEdited(recipe);
  const { reviews, days } = await lossOf(db, recipe.videoId);
  if (!edited && !reviews) {
    const kept = await snapshotRecipe(db, recipe.videoId);
    await deleteRecipe(db, recipe.videoId);
    after();
    showSnack(
      days ? '내 레시피와 캘린더에서 뺐어요' : '내 레시피에서 뺐어요',
      kept ? { label: '되돌리기', onPress: () => void restoreRecipe(db, kept).then(() => {
        recipesChanged();
        undone?.();
      }) } : undefined,
    );
    return;
  }
  showConfirm({
    title: '내 레시피에서 뺄까요?',
    message: lossText(edited, reviews, days),
    confirmLabel: '빼기',
    danger: true,
    onConfirm: () => deleteRecipe(db, recipe.videoId).then(after),
  });
}

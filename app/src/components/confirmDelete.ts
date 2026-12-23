import { markSaved } from '../api/community';
import type { Db } from '../db/recipes';
import { isEdited } from '../shared/edits';
import { eulOf } from '../shared/josa';
import type { Recipe } from '../shared/recipe';
import { displayName } from '../shared/title';
import { showConfirm, showSnack } from './dialogs';
import { lossOf, lossText } from './loss';

/** 삭제하기 전에, 함께 없어지는 것까지 알리고 묻는다. 삭제한 뒤에는 무엇을 삭제했는지 알리고 서버의 담은 수에서도 뺀다. */
export async function confirmDelete(db: Db, recipe: Recipe, remove: () => unknown): Promise<void> {
  const { reviews, days } = await lossOf(db, recipe.videoId);
  const lost = lossText(isEdited(recipe), reviews, days);
  const name = displayName(recipe);
  showConfirm({
    title: `"${name}"${eulOf(name)} 삭제할까요?`,
    message: lost || undefined,
    confirmLabel: '삭제',
    danger: true,
    onConfirm: () =>
      void Promise.resolve(remove()).then(() => {
        markSaved(recipe.videoId, false);
        showSnack(`"${name}"${eulOf(name)} 삭제했어요`);
      }),
  });
}

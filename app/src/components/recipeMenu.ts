import { setState } from '../db/meta';
import { deleteRecipe, type Db } from '../db/recipes';
import type { Recipe } from '../shared/recipe';
import { displayName } from '../shared/title';
import { thumb } from '../theme';
import { confirmDelete } from './confirmDelete';
import { openAddToPlan } from './addToPlan';
import { showMenu, showSnack } from './dialogs';
import { tick } from '../flow/haptic';

// 카드를 길게 눌렀을 때 나오는 메뉴
export function recipeMenu(db: Db, recipe: Recipe, favorite: boolean, reload: () => void) {
  showMenu({
    title: displayName(recipe),
    subtitle: recipe.channel,
    photo: thumb(recipe.videoId),
    items: [
      { label: '캘린더에 넣기', icon: 'calendar', onPress: () => openAddToPlan(db, recipe) },
      {
        label: favorite ? '관심 빼기' : '관심 넣기',
        icon: 'heart',
        onPress: () => {
          tick();
          setState(db, recipe.videoId, { favorite: !favorite }).then(() => {
            showSnack(favorite ? '관심에서 뺐어요' : '관심에 넣었어요');
            reload();
          });
        },
      },
      {
        label: '삭제',
        icon: 'trash',
        danger: true,
        onPress: () => void confirmDelete(db, recipe, () => deleteRecipe(db, recipe.videoId).then(reload)),
      },
    ],
  });
}

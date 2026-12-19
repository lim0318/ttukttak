import { setState } from '../db/meta';
import { deleteRecipe, type Db } from '../db/recipes';
import type { Recipe } from '../shared/recipe';
import { displayName } from '../shared/title';
import { thumb } from '../theme';
import { confirmDelete } from './confirmDelete';
import { showMenu } from './dialogs';

// 카드를 길게 눌렀을 때 나오는 메뉴
export function recipeMenu(db: Db, recipe: Recipe, favorite: boolean, reload: () => void) {
  showMenu({
    title: displayName(recipe),
    subtitle: recipe.channel,
    photo: thumb(recipe.videoId),
    items: [
      {
        label: favorite ? '관심 빼기' : '관심 넣기',
        icon: 'heart',
        onPress: () => setState(db, recipe.videoId, { favorite: !favorite }).then(reload),
      },
      {
        label: '삭제',
        icon: 'trash',
        danger: true,
        onPress: () => confirmDelete(displayName(recipe), () => deleteRecipe(db, recipe.videoId).then(reload)),
      },
    ],
  });
}

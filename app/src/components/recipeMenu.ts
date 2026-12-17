import { Alert } from 'react-native';
import { setState } from '../db/meta';
import { deleteRecipe, type Db } from '../db/recipes';
import type { Recipe } from '../shared/recipe';
import { displayName } from '../shared/title';
import { confirmDelete } from './confirmDelete';

// 카드를 길게 눌렀을 때 나오는 메뉴
export function recipeMenu(db: Db, recipe: Recipe, favorite: boolean, reload: () => void) {
  Alert.alert(displayName(recipe), undefined, [
    {
      text: favorite ? '즐겨찾기 빼기' : '즐겨찾기',
      onPress: () => setState(db, recipe.videoId, { favorite: !favorite }).then(reload),
    },
    {
      text: '삭제',
      style: 'destructive',
      onPress: () => confirmDelete(displayName(recipe), () => deleteRecipe(db, recipe.videoId).then(reload)),
    },
    { text: '닫기', style: 'cancel' },
  ]);
}

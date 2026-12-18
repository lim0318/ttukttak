import { fireEvent, render, screen } from '@testing-library/react-native';
import RecipeCell from '../src/components/RecipeCell';
import type { Recipe } from '../src/shared/recipe';

const recipe = { videoId: 'abc', title: '김치볶음밥', channel: '채널', ingredients: [], steps: [] } as unknown as Recipe;

test('카드의 하트를 누르면 관심 토글이 불리고 카드 열기는 불리지 않는다', async () => {
  const onFavorite = jest.fn();
  const onPress = jest.fn();
  await render(<RecipeCell recipe={recipe} favorite={false} onFavorite={onFavorite} onPress={onPress} onLongPress={() => {}} />);
  await fireEvent.press(screen.getByLabelText('관심 넣기'));
  expect(onFavorite).toHaveBeenCalledTimes(1);
  expect(onPress).not.toHaveBeenCalled();
});

test('관심에 담긴 카드의 하트는 관심 빼기로 읽힌다', async () => {
  await render(<RecipeCell recipe={recipe} favorite onFavorite={() => {}} onPress={() => {}} onLongPress={() => {}} />);
  expect(screen.getByLabelText('관심 빼기')).toBeTruthy();
});

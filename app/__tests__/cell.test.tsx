import { render, screen } from '@testing-library/react-native';
import RecipeCell from '../src/components/RecipeCell';

const recipe = { videoId: 'a', title: '두부조림', channel: '정호영의 오늘도 요리', createdAt: 1, durationSec: 1, ingredients: [], steps: [] };

test('카드에 채널명을 한 줄로 보여주고, 채널명이 없으면 비운다', async () => {
  const view = await render(<RecipeCell recipe={recipe} onPress={() => {}} onLongPress={() => {}} />);
  expect(screen.getByText('정호영의 오늘도 요리').props.numberOfLines).toBe(1);
  await view.rerender(<RecipeCell recipe={{ ...recipe, channel: '' }} onPress={() => {}} onLongPress={() => {}} />);
  expect(screen.queryByText('정호영의 오늘도 요리')).toBeNull();
});

test('별점은 별 다섯 칸으로, 후기가 없으면 후기 없음으로 보여준다', async () => {
  const view = await render(<RecipeCell recipe={recipe} stars={5} onPress={() => {}} onLongPress={() => {}} />);
  screen.getByText('★★★★★ 5.0');
  await view.rerender(<RecipeCell recipe={recipe} stars={2} onPress={() => {}} onLongPress={() => {}} />);
  screen.getByText('★★☆☆☆ 2.0');
  await view.rerender(<RecipeCell recipe={recipe} onPress={() => {}} onLongPress={() => {}} />);
  screen.getByText('후기 없음');
});

test('평균이 소수면 반올림한 별과 소수 둘째 자리 점수를 함께 보여준다', async () => {
  await render(<RecipeCell recipe={recipe} stars={4.95} onPress={() => {}} onLongPress={() => {}} />);
  screen.getByText('★★★★★ 4.95');
});

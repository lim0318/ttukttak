import { fireEvent, render, screen } from '@testing-library/react-native';
import PlanPickSheet from '../src/components/PlanPickSheet';
import type { Recipe } from '../src/shared/recipe';

const make = (videoId: string, title: string, names: string[]): Recipe => ({
  videoId, title, channel: '채널', createdAt: 1, durationSec: 100,
  ingredients: names.map(name => ({ name })),
  steps: [{ text: '만든다', ingredients: [], startSec: 1, endSec: 20 }],
});
const tofu = make('aaaaaaaaaaa', '두부조림', ['두부', '대파']);
const stew = make('bbbbbbbbbbb', '김치찌개', ['김치', '돼지고기']);

const sheet = (props: Partial<React.ComponentProps<typeof PlanPickSheet>> = {}) => (
  <PlanPickSheet visible bottomInset={0} day="2026-12-22" recipes={[tofu, stew]} pantry={['두부', '대파']} onPick={jest.fn()} onClose={jest.fn()} {...props} />
);

test('제목에 요일과 날짜가 나온다', async () => {
  await render(sheet());
  screen.getByText('12월 22일 (화) 요리 추가');
});

test('날짜가 사라져도 제목은 마지막 날짜로 남는다', async () => {
  const view = await render(sheet());
  await view.rerender(sheet({ day: null }));
  screen.getByText('12월 22일 (화) 요리 추가');
});

test('냉장고 재료로 만들 수 있는 요리가 위 묶음에 있고 전체에도 나온다', async () => {
  await render(sheet());
  screen.getByText('지금 냉장고 재료로 만들 수 있어요');
  expect(screen.getAllByRole('button', { name: '두부조림' })).toHaveLength(2);
  expect(screen.getAllByRole('button', { name: '김치찌개' })).toHaveLength(1);
});

test('검색하면 이름이나 재료가 맞는 줄만 남는다', async () => {
  await render(sheet());
  await fireEvent.changeText(screen.getByPlaceholderText('요리 이름이나 재료'), '돼지');
  expect(screen.queryByRole('button', { name: '두부조림' })).toBeNull();
  screen.getByRole('button', { name: '김치찌개' });
});

test('줄을 누르면 그 요리를 고른다', async () => {
  const onPick = jest.fn();
  await render(sheet({ onPick }));
  await fireEvent.press(screen.getByRole('button', { name: '김치찌개' }));
  expect(onPick).toHaveBeenCalledWith(stew);
});

test('레시피가 없으면 안내만 나온다', async () => {
  await render(sheet({ recipes: [] }));
  screen.getByText('아직 레시피가 없어요');
  expect(screen.queryByText('전체')).toBeNull();
});

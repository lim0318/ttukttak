import { fireEvent, render, screen } from '@testing-library/react-native';
import DayPickerSheet from '../src/components/DayPickerSheet';

const wednesday = new Date(2026, 11, 23);
const sheet = (props: Partial<React.ComponentProps<typeof DayPickerSheet>> = {}) => (
  <DayPickerSheet title="캘린더에 넣기" subtitle="두부조림" marked={[]} today={wednesday} bottomInset={0} onConfirm={jest.fn()} onClose={jest.fn()} {...props} />
);

test('지난 날은 눌러도 고를 수 없다', async () => {
  await render(sheet());
  const past = screen.getByRole('button', { name: '12월 22일 (화)' });
  expect(past.props.accessibilityState.disabled).toBe(true);
  await fireEvent.press(past);
  expect(screen.getByRole('button', { name: /에 넣기|넣기/ }).props.accessibilityState.disabled).toBe(true);
});

test('두 날을 고르면 버튼에 날 수가 나오고 누르면 그 날들을 넘긴다', async () => {
  const onConfirm = jest.fn();
  await render(sheet({ onConfirm }));
  await fireEvent.press(screen.getByRole('button', { name: '12월 25일 (금)' }));
  await fireEvent.press(screen.getByRole('button', { name: '12월 24일 (목)' }));
  await fireEvent.press(screen.getByRole('button', { name: '2일에 넣기' }));
  expect(onConfirm).toHaveBeenCalledWith(['2026-12-24', '2026-12-25']);
});

test('고른 날을 다시 누르면 풀리고, 아무것도 없으면 버튼이 꺼진다', async () => {
  await render(sheet());
  await fireEvent.press(screen.getByRole('button', { name: '12월 25일 (금)' }));
  await fireEvent.press(screen.getByRole('button', { name: '12월 25일 (금)' }));
  expect(screen.getByRole('button', { name: '넣기' }).props.accessibilityState.disabled).toBe(true);
});

test('두 주의 같은 요일을 고르면 요일 대신 날 수로 말하고, 표시된 날이 없으면 안내도 없다', async () => {
  await render(sheet());
  await fireEvent.press(screen.getByRole('button', { name: '12월 28일 (월)' }));
  await fireEvent.press(screen.getByRole('button', { name: '12월 24일 (목)' }));
  screen.getByRole('button', { name: '2일에 넣기' });
  expect(screen.queryByText('점은 이미 넣은 날이에요.')).toBeNull();
});

test('이미 메뉴가 있는 날은 이름에 표시된다', async () => {
  await render(sheet({ marked: ['2026-12-25'] }));
  screen.getByRole('button', { name: '12월 25일 (금) 예정 있음' });
  screen.getByText('점은 이미 넣은 날이에요.');
  screen.getByText('이번 주');
  screen.getByText('다음 주');
});

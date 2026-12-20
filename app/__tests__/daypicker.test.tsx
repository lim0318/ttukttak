import { fireEvent, render, screen } from '@testing-library/react-native';
import DayPickerSheet from '../src/components/DayPickerSheet';

const wednesday = new Date(2026, 11, 23);
const sheet = (props: Partial<React.ComponentProps<typeof DayPickerSheet>> = {}) => (
  <DayPickerSheet title="메뉴에 넣기" subtitle="두부조림" marked={[]} today={wednesday} bottomInset={0} onConfirm={jest.fn()} onClose={jest.fn()} {...props} />
);

test('지난 날은 눌러도 고를 수 없다', async () => {
  await render(sheet());
  const past = screen.getByRole('button', { name: '12/22 (화)' });
  expect(past.props.accessibilityState.disabled).toBe(true);
  await fireEvent.press(past);
  expect(screen.getByRole('button', { name: /에 넣기|넣기/ }).props.accessibilityState.disabled).toBe(true);
});

test('두 날을 고르면 버튼에 요일이 나오고 누르면 그 날들을 넘긴다', async () => {
  const onConfirm = jest.fn();
  await render(sheet({ onConfirm }));
  await fireEvent.press(screen.getByRole('button', { name: '12/25 (금)' }));
  await fireEvent.press(screen.getByRole('button', { name: '12/24 (목)' }));
  await fireEvent.press(screen.getByRole('button', { name: '목, 금에 넣기' }));
  expect(onConfirm).toHaveBeenCalledWith(['2026-12-24', '2026-12-25']);
});

test('고른 날을 다시 누르면 풀리고, 아무것도 없으면 버튼이 꺼진다', async () => {
  await render(sheet());
  await fireEvent.press(screen.getByRole('button', { name: '12/25 (금)' }));
  await fireEvent.press(screen.getByRole('button', { name: '12/25 (금)' }));
  expect(screen.getByRole('button', { name: '넣기' }).props.accessibilityState.disabled).toBe(true);
});

test('이미 메뉴가 있는 날은 이름에 표시된다', async () => {
  await render(sheet({ marked: ['2026-12-25'] }));
  screen.getByRole('button', { name: '12/25 (금) 메뉴 있음' });
  screen.getByText('점은 이 요리가 이미 든 날이에요. 같은 요리를 여러 날 고를 수 있어요.');
  screen.getByText('이번 주');
  screen.getByText('다음 주');
});

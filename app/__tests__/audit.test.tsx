import { act, fireEvent, render, screen } from '@testing-library/react-native';
import FilterSheet from '../src/components/FilterSheet';
import ReportSheet from '../src/components/ReportSheet';
import Reviews from '../src/components/Reviews';
import { hideSnack } from '../src/components/dialogs';
import { addReview } from '../src/db/reviews';
import { NO_FILTERS } from '../src/flow/filters';

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('../src/db/reviews', () => ({ addReview: jest.fn(() => new Promise(r => setTimeout(r, 10))), updateReview: jest.fn(), deleteReview: jest.fn() }));
afterAll(() => hideSnack());

test('후기 남기기를 잇달아 두 번 눌러도 한 번만 남긴다', async () => {
  await render(<Reviews db={{} as never} videoId="a" reviews={[]} onChange={() => {}} />);
  await fireEvent.press(screen.getByRole('button', { name: '별 4개' }));
  const save = screen.getByRole('button', { name: '후기 남기기' });
  await act(async () => {
    fireEvent.press(save);
    fireEvent.press(save);
    await new Promise(r => setTimeout(r, 30));
  });
  expect(addReview).toHaveBeenCalledTimes(1);
});

test('틀린 곳 알리기를 다시 열면 지난번 실패 문구가 없다', async () => {
  const sheet = (visible: boolean) => <ReportSheet visible={visible} bottomInset={0} onClose={() => {}} onSend={async () => false} />;
  const view = await render(sheet(true));
  await act(async () => fireEvent.press(screen.getByRole('button', { name: '보내기' })));
  screen.getByText('보내지 못했어요. 잠시 후 다시 해 주세요.');
  await view.rerender(sheet(false));
  await view.rerender(sheet(true));
  expect(screen.queryByText('보내지 못했어요. 잠시 후 다시 해 주세요.')).toBeNull();
});

test('인기 요리를 다시 받는 동안에는 0개라고 하지 않는다', async () => {
  await render(
    <FilterSheet visible bottomInset={0} onClose={() => {}} filters={NO_FILTERS} cuisine="전체" cuisines={[]} onFilters={() => {}} onCuisine={() => {}} onReset={() => {}} count={undefined} />,
  );
  screen.getByRole('button', { name: '보기' });
});

import { act, fireEvent, render, screen } from '@testing-library/react-native';
import RecipeScreen from '../src/app/recipe/[videoId]';
import DialogHost, { closeDialog, currentDialog, hideSnack } from '../src/components/dialogs';
import { saveRecipe } from '../src/db/recipes';

const mockDb = {};
let mockBack: (() => void) | null = null;
jest.mock('../src/api/call', () => ({ callAnalyze: jest.fn(), callSearch: jest.fn(), callReport: jest.fn() }));
jest.mock('../src/api/analyze', () => ({ fetchPreview: jest.fn(async () => null) }));
jest.mock('expo-router', () => {
  const { useEffect } = require('react');
  const { Text } = require('react-native');
  return {
    useRouter: () => ({ push: jest.fn(), back: jest.fn() }),
    useLocalSearchParams: () => ({ videoId: 'abcdefghijk' }),
    useFocusEffect: (cb: () => void) => useEffect(cb, [cb]),
    usePreventRemove: (on: boolean, cb: () => void) => void (mockBack = on ? cb : null),
    Stack: {
      Screen: ({ options }: { options: any }) => (
        <>
          {options.title ? <Text>{options.title}</Text> : null}
          {options.headerLeft?.()}
          {options.headerRight?.()}
        </>
      ),
    },
  };
});
jest.mock('react-native-safe-area-context', () => {
  const { View } = require('react-native');
  return { SafeAreaView: View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});
jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => mockDb }));
jest.mock('../src/db/shopping', () => ({ addFromRecipe: jest.fn(), listPantry: jest.fn(async () => []), setPantry: jest.fn() }));
jest.mock('../src/db/reviews', () => ({ ...jest.requireActual('../src/db/reviews'), listReviews: jest.fn(async () => []) }));
jest.mock('../src/db/recipes', () => ({
  getRecipe: jest.fn(async () => ({
    videoId: 'abcdefghijk', title: '계란말이', channel: '채널', createdAt: 1, durationSec: 60, cuisine: '한식', category: '반찬',
    ingredients: [{ name: '달걀', amount: '4개' }], steps: [{ text: '굽는다', ingredients: [], startSec: 0, endSec: 9 }],
  })),
  saveRecipe: jest.fn(async () => {}),
  deleteRecipe: jest.fn(),
}));
jest.mock('../src/db/meta', () => ({ getState: jest.fn(async () => ({ favorite: false, have: [] })), setState: jest.fn(async () => {}) }));

beforeEach(() => {
  closeDialog();
  hideSnack();
  jest.clearAllMocks();
});

const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));
const startEditing = async () => {
  await render(
    <>
      <RecipeScreen />
      <DialogHost />
    </>,
  );
  await fireEvent.press(await screen.findByRole('button', { name: '더보기' }));
  await press('내용 수정');
};

test('고치는 동안에는 취소와 저장만 있고, 화면을 벗어나는 버튼은 없다', async () => {
  await startEditing();
  screen.getByText('수정');
  screen.getByRole('button', { name: '수정 취소' });
  screen.getByRole('button', { name: '저장' });
  for (const name of ['뚝딱 만들기', '관심', '장보기에 담기', '후기 보기', '더보기']) expect(screen.queryByRole('button', { name })).toBeNull();
});

test('종류를 눌러도 저장을 누르기 전에는 아무것도 저장하지 않는다', async () => {
  await startEditing();
  await press('중식');
  expect(saveRecipe).not.toHaveBeenCalled();
  await press('저장');
  expect(saveRecipe).toHaveBeenCalledTimes(1);
  expect(saveRecipe).toHaveBeenCalledWith(mockDb, expect.objectContaining({ cuisine: '중식', original: expect.objectContaining({ cuisine: '한식' }) }));
  screen.getByRole('button', { name: '뚝딱 만들기' });
});

test('바꾼 뒤 취소하면 묻고, 나가면 고치기 전으로 돌아간다', async () => {
  await startEditing();
  await fireEvent.changeText(screen.getByDisplayValue('계란말이'), '치즈 계란말이');
  await press('수정 취소');
  expect(currentDialog()).toMatchObject({ kind: 'confirm', title: '저장하지 않고 나갈까요?', message: '수정한 내용이 사라져요.' });
  await press('나가기');
  expect(screen.queryByDisplayValue('치즈 계란말이')).toBeNull();
  screen.getByText('계란말이');
  screen.getByRole('button', { name: '뚝딱 만들기' });
  expect(saveRecipe).not.toHaveBeenCalled();
});

test('바꾼 게 없으면 묻지 않고 바로 끝난다', async () => {
  await startEditing();
  await press('수정 취소');
  expect(currentDialog()).toBeNull();
  screen.getByRole('button', { name: '뚝딱 만들기' });
});

test('뒤로 가기도 취소와 같게 묻는다', async () => {
  await startEditing();
  await fireEvent.changeText(screen.getByDisplayValue('4개'), '5개');
  await act(async () => mockBack!());
  expect(currentDialog()).toMatchObject({ title: '저장하지 않고 나갈까요?' });
  await press('취소');
  screen.getByDisplayValue('5개');
});

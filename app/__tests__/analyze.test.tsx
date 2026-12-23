import { fireEvent, render, screen } from '@testing-library/react-native';
import Analyze from '../src/app/analyze/[videoId]';
import { getJobs, resetJobs } from '../src/flow/jobs';
import { addRecipe } from '../src/flow/addRecipe';
import { ApiError } from '../src/api/analyze';

let mockFocused = false;
const mockRouter = { replace: jest.fn(), back: jest.fn(), canGoBack: () => true };
jest.mock('expo-router', () => {
  const { useEffect } = require('react');
  return {
    useRouter: () => mockRouter,
    useLocalSearchParams: () => ({ videoId: 'aaaaaaaaaaa' }),
    useFocusEffect: (cb: () => void) => useEffect(() => { if (mockFocused) cb(); }),
  };
});
jest.mock('../src/api/call', () => ({ callAnalyze: jest.fn() }));
jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => mockRouter }));
jest.mock('../src/flow/addRecipe', () => ({ addRecipe: jest.fn(async () => 'saved') }));
beforeEach(() => { resetJobs(); jest.clearAllMocks(); mockFocused = false; });

test('a finished analysis waits for its own screen before navigating', async () => {
  const view = await render(<Analyze />);
  expect(mockRouter.replace).not.toHaveBeenCalled();
  mockFocused = true;
  await view.rerender(<Analyze />);
  expect(mockRouter.replace).toHaveBeenCalledWith('/recipe/aaaaaaaaaaa');
});
test('leaving keeps the analysis, cancel stops it', async () => {
  (addRecipe as jest.Mock).mockImplementation(() => new Promise(() => {}));
  const view = await render(<Analyze />);
  await view.unmount();
  expect(getJobs()).toMatchObject([{ status: 'running' }]);
  await render(<Analyze />);
  await fireEvent.press(screen.getByRole('button', { name: '가져오기 취소' }));
  expect(getJobs()).toEqual([]);
  expect(mockRouter.back).toHaveBeenCalled();
});

test.each(['daily_limit', 'not_cooking'])('다시 해도 안 되는 실패(%s)에는 돌아가기만 있다', async code => {
  (addRecipe as jest.Mock).mockRejectedValueOnce(new ApiError(code));
  await render(<Analyze />);
  await screen.findByRole('button', { name: '돌아가기' });
  expect(screen.queryByRole('button', { name: '다시 시도' })).toBeNull();
});

test('잠깐의 문제에는 다시 시도가 있다', async () => {
  (addRecipe as jest.Mock).mockRejectedValueOnce(new ApiError('offline'));
  await render(<Analyze />);
  await screen.findByRole('button', { name: '다시 시도' });
});

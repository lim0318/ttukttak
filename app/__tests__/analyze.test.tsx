import { render } from '@testing-library/react-native';
import Analyze from '../src/app/analyze/[videoId]';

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
jest.mock('../src/api/model', () => ({ generate: jest.fn() }));
jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => mockRouter }));
jest.mock('../src/flow/addRecipe', () => ({ addRecipe: jest.fn(async () => 'saved') }));

test('a finished analysis waits for its own screen before navigating', async () => {
  const view = await render(<Analyze />);
  expect(mockRouter.replace).not.toHaveBeenCalled();
  mockFocused = true;
  await view.rerender(<Analyze />);
  expect(mockRouter.replace).toHaveBeenCalledWith('/recipe/aaaaaaaaaaa');
});

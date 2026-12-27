import { act, fireEvent, render, screen } from '@testing-library/react-native';
import Menu from '../src/app/(tabs)/menu';
import { addPlan } from '../src/db/plan';
import type { Recipe } from '../src/shared/recipe';

const mockDb = {};
const mockCapture: { props?: { day: string | null; onPick: (r: Recipe) => void } } = {};
jest.mock('expo-router', () => {
  const { useEffect } = require('react');
  return { useRouter: () => ({ push: jest.fn(), navigate: jest.fn() }), useFocusEffect: (cb: () => void) => useEffect(cb, [cb]) };
});
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => mockDb }));
jest.mock('../src/db/recipes', () => ({ listRecipes: jest.fn(async () => []) }));
jest.mock('../src/db/shopping', () => ({ listPantry: jest.fn(async () => []) }));
jest.mock('../src/api/community', () => ({ fetchPopular: jest.fn(async () => null) }));
jest.mock('../src/db/cooked', () => ({ listCooked: jest.fn(async () => []) }));
jest.mock('../src/db/plan', () => ({
  listPlan: jest.fn(async () => []), removePlan: jest.fn(async () => {}), pruneBefore: jest.fn(async () => {}), addPlan: jest.fn(async () => {}),
}));
jest.mock('../src/flow/planShopping', () => ({ planShopped: jest.fn(async () => false), planShoppingCount: jest.fn(async () => 0), addPlanToShopping: jest.fn(async () => 0) }));
jest.mock('../src/components/PlanPickSheet', () => ({
  __esModule: true,
  default: (props: { day: string | null; onPick: (r: Recipe) => void }) => {
    mockCapture.props = props;
    return null;
  },
}));

const stew = {
  videoId: 'bbbbbbbbbbb', title: '김치찌개', channel: '채널', createdAt: 1, durationSec: 100,
  ingredients: [{ name: '김치' }], steps: [{ text: '만든다', ingredients: [], startSec: 1, endSec: 20 }],
} as Recipe;

test('같은 요리를 한 번의 눌림 안에서 두 번 고르는 더블탭도 한 번만 넣는다', async () => {
  await render(<Menu />);
  await fireEvent.press((await screen.findAllByRole('button', { name: /요리 추가$/, disabled: false }))[0]);
  expect(mockCapture.props?.day).not.toBeNull();
  await act(async () => {
    mockCapture.props!.onPick(stew);
    mockCapture.props!.onPick(stew);
  });
  expect(addPlan).toHaveBeenCalledTimes(1);
});

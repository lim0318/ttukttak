import { render, screen } from '@testing-library/react-native';
import AddFab from '../src/components/AddFab';

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));

test('레시피 추가 버튼은 글자 없는 동그란 + 이고, 이름은 읽어 주는 말로 남는다', async () => {
  await render(<AddFab onPress={() => {}} />);
  expect(screen.getByRole('button', { name: '레시피 추가' })).toBeTruthy();
  expect(screen.queryByText('레시피 추가')).toBeNull();
});

import { render } from '@testing-library/react-native';
import { StyleSheet, type ViewStyle } from 'react-native';
import CategoryTabs from '../src/components/CategoryTabs';

test('아래 목록이 길어도 종류 탭은 눌리지 않아 이름이 잘리지 않는다', async () => {
  const view = await render(<CategoryTabs options={['전체', '밥']} selected="전체" onSelect={() => {}} />);
  const bar = view.toJSON() as unknown as { props: { style: ViewStyle } };
  expect(StyleSheet.flatten(bar.props.style)?.flexShrink).toBe(0);
});

test('종류 탭은 그림 없이 글자만 보인다', async () => {
  const view = await render(<CategoryTabs options={['전체', '밥']} selected="전체" onSelect={() => {}} />);
  expect(JSON.stringify(view.toJSON())).not.toContain('"Image"');
});

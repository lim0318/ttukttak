import { render, screen } from '@testing-library/react-native';
import Button from '../src/components/Button';
import { C } from '../src/theme';

test('눌리지 않는 버튼은 종류와 상관없이 연회색 바탕에 회색 글자다', async () => {
  const onPress = jest.fn();
  await render(
    <>
      <Button title="기본" disabled onPress={onPress} />
      <Button title="강조" kind="accent" disabled onPress={onPress} />
      <Button title="보조" kind="sub" disabled onPress={onPress} />
    </>,
  );
  for (const name of ['기본', '강조', '보조']) {
    expect(screen.getByRole('button', { name })).toHaveStyle({ backgroundColor: C.line });
    expect(screen.getByText(name)).toHaveStyle({ color: C.sub });
  }
});

test('검은 화면의 버튼만 흐리게 한다', async () => {
  await render(<Button title="이전" kind="dark" disabled onPress={jest.fn()} />);
  expect(screen.getByRole('button', { name: '이전' })).toHaveStyle({ opacity: 0.35 });
});

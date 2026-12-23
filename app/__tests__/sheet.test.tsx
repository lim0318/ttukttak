import { render, screen, within } from '@testing-library/react-native';
import { StyleSheet, Text } from 'react-native';
import Sheet from '../src/components/Sheet';

// 키보드를 피하는 틀 안에 창 전체가 있어야 키보드가 입력칸과 버튼을 가리지 않는다.
test('아래에서 올라오는 창은 제목과 내용이 모두 키보드를 피하는 틀 안에 있다', async () => {
  await render(
    <Sheet visible onClose={() => {}} bottomInset={0} title="제목">
      <Text>내용</Text>
    </Sheet>,
  );
  const avoid = within(screen.getByTestId('sheet-keyboard'));
  avoid.getByText('제목');
  avoid.getByText('내용');
});

// 어두운 배경이 창 뒤까지 깔려야 둥근 모서리에 밝은 귀퉁이가 보이지 않는다.
test('어두운 배경은 화면 전체를 덮는다', async () => {
  await render(
    <Sheet visible onClose={() => {}} bottomInset={0} title="제목">
      <Text>내용</Text>
    </Sheet>,
  );
  expect(StyleSheet.flatten(screen.getByLabelText('닫기').props.style)).toMatchObject({ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 });
});

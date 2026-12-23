import { StyleSheet, TextInput, type TextInputProps } from 'react-native';
import { C } from '../theme';

/**
 * 여러 줄 입력칸. 줄 높이를 꼭 준다. 없으면 안드로이드에서 글이 칸보다 몇 픽셀 커져서,
 * 그 위를 밀 때 입력칸이 손짓을 붙잡아 화면이 스크롤되지 않는다.
 * 배경색도 준다. 줄 높이와 테두리가 있는데 배경색이 없으면 칸 아래에 검은 선이 생긴다.
 */
export default function MultilineInput({ style, ...props }: TextInputProps) {
  const { fontSize = 14 } = StyleSheet.flatten(style) ?? {};
  return <TextInput {...props} multiline style={[{ lineHeight: Math.round(fontSize * 1.4), backgroundColor: C.bg }, style]} />;
}

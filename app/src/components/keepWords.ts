import { Platform } from 'react-native';

// 안드로이드는 한글을 글자 단위로 아무 데서나 줄을 바꾼다. 단어 안 글자 사이에 붙임 표시(U+2060)를 넣어
// 띄어쓰기에서만 줄이 바뀌게 한다. 눈에는 보이지 않고, iOS 는 그대로 둔다.
const JOIN = String.fromCharCode(0x2060);

export function keepWords(text: string): string {
  if (Platform.OS !== 'android') return text;
  return text
    .split(/(\s+)/)
    .map(part => (/^\s*$/.test(part) ? part : Array.from(part).join(JOIN)))
    .join('');
}

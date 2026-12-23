import { Platform } from 'react-native';
import { keepWords } from '../src/components/keepWords';

const JOIN = String.fromCharCode(0x2060);
const original = Platform.OS;
afterEach(() => {
  Platform.OS = original;
});

test('안드로이드에서는 단어 안 글자 사이에 붙임 표시를 넣고, 띄어쓰기와 줄바꿈은 그대로 둔다', () => {
  Platform.OS = 'android';
  expect(keepWords('물기를 닦는다')).toBe(['물', '기', '를'].join(JOIN) + ' ' + ['닦', '는', '다'].join(JOIN));
  expect(keepWords('끓여요.\n불 줄여요')).toBe(['끓', '여', '요', '.'].join(JOIN) + '\n' + '불' + ' ' + ['줄', '여', '요'].join(JOIN));
  expect(keepWords('')).toBe('');
});

test('붙임 표시를 빼면 원래 글과 같다', () => {
  Platform.OS = 'android';
  const text = '키친타월로 물기를 닦아낸다. 1개 + 2큰술';
  expect(keepWords(text).split(JOIN).join('')).toBe(text);
});

test('iOS 는 글을 바꾸지 않는다', () => {
  Platform.OS = 'ios';
  expect(keepWords('물기를 닦는다')).toBe('물기를 닦는다');
});

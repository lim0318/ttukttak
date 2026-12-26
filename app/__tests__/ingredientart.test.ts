import { artName, seasoningLast } from '../src/flow/ingredientArt';
import { INGREDIENT_IMAGES } from '../src/components/ingredientImages';
import { DICT } from '../src/shared/ingredientDict';

test('전용 그림이 있는 재료는 제 그림을 쓰고, 별칭과 손질 말도 같은 그림이다', () => {
  expect(artName('양파')).toBe('onion');
  expect(artName('다진 마늘')).toBe('garlic');
  expect(artName('파')).toBe('greenonion');
  expect(artName('달걀')).toBe(artName('계란'));
});

test('가족끼리는 그림 한 장을 같이 쓴다', () => {
  for (const n of ['삼겹살', '목살', '앞다리살']) expect(artName(n)).toBe('pork');
  for (const n of ['청양고추', '홍고추', '풋고추']) expect(artName(n)).toBe('chili');
  for (const n of ['표고버섯', '팽이버섯', '버섯']) expect(artName(n)).toBe('mushroom');
});

test('전용 그림이 없으면 분류 그림, 사전에도 없으면 기타 그림이다', () => {
  expect(artName('연근')).toBe('g-veg');
  expect(artName('문어다리')).toBe('g-etc');
  expect(artName('두반장')).toBe('g-sauce');
});

test('사전의 모든 재료에 그림 파일이 있다', () => {
  for (const e of DICT) expect([e.name, INGREDIENT_IMAGES[artName(e.name)] !== undefined]).toEqual([e.name, true]);
});

test('양념은 뒤로 보내고 나머지 순서는 그대로 둔다', () => {
  expect(seasoningLast(['간장', '두부', '설탕', '양파'])).toEqual(['두부', '양파', '간장', '설탕']);
});

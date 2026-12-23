import { eul, eulOf, iga, igaOf } from '../src/shared/josa';

test('받침에 맞춰 조사를 붙인다', () => {
  expect([eul('두부'), eul('목살덮밥')]).toEqual(['두부를', '목살덮밥을']);
  expect([iga('대파'), iga('당근')]).toEqual(['대파가', '당근이']);
  expect([eulOf('두부'), eulOf('밥'), igaOf('대파'), igaOf('밥')]).toEqual(['를', '을', '가', '이']);
});

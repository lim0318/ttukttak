import { pickToday } from '../src/flow/today';
import type { Recipe } from '../src/shared/recipe';

const recipe = (videoId: string, ...names: string[]): Recipe => ({ videoId, title: videoId, channel: '', createdAt: 1, durationSec: 1, steps: [], ingredients: names.map(name => ({ name })) });
const all = [recipe('ready', '두부'), recipe('one', '두부', '대파'), recipe('far', '당면', '시금치', '당근')];
const none = new Set<string>();

test('지금 만들 수 있는 것만 먼저 고른다', () => {
  expect(pickToday(all, ['두부'], none).map(p => [p.recipe.videoId, p.missing])).toEqual([['ready', []]]);
});

test('만들 수 있는 것이 없으면 1~2개 모자란 것을 적게 모자란 것부터 고른다', () => {
  expect(pickToday(all, ['두부'], new Set(['ready'])).map(p => [p.recipe.videoId, p.missing])).toEqual([['one', ['대파']]]);
  expect(pickToday(all, [], none).map(p => p.recipe.videoId)).toEqual(['ready', 'one']);
});

test('모두 빠지면 빈 목록이다', () => {
  expect(pickToday(all, ['두부'], new Set(['ready', 'one']))).toEqual([]);
});

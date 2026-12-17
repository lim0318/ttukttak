export const PROMPT = `이 영상이 요리 영상인지 판단하고, 요리 영상이면 따라 만들 수 있게 재료와 단계를 정리해라.

규칙:
- 모든 글은 한국어로 쓴다. 유튜버의 말이나 자막을 그대로 옮기지 말고 짧게 새로 쓴다.
- 영상에 나오지 않은 재료나 분량을 지어내지 않는다. 분량을 알 수 없으면 amount 를 생략한다.
- startSec, endSec 는 영상 시작부터의 초(정수)다. "1:12" 같은 문자열이 아니라 72 처럼 숫자로 쓴다.
- 각 단계의 구간은 그 동작이 실제로 화면에 보이는 장면이다. 동작이 잘리지 않게 하고 가능하면 60초 이하로 잡는다.
- 요리가 여러 가지면 재료와 단계의 dish 에 요리 이름을 적는다. 하나면 생략한다.
- durationSec 는 영상 전체 길이(초)다.
- 요리 영상이 아니면 isCooking 을 false 로 하고 ingredients 와 steps 를 빈 배열로 둔다.`;

const text = { type: 'string' };
const seconds = { type: 'integer' };

export const SCHEMA = {
  type: 'object',
  properties: {
    isCooking: { type: 'boolean' },
    durationSec: seconds,
    servings: text,
    ingredients: {
      type: 'array',
      items: { type: 'object', properties: { dish: text, name: text, amount: text }, required: ['name'] },
    },
    steps: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          dish: text,
          text,
          ingredients: { type: 'array', items: text },
          startSec: seconds,
          endSec: seconds,
          tip: text,
        },
        required: ['text', 'ingredients', 'startSec', 'endSec'],
      },
    },
  },
  required: ['isCooking', 'durationSec', 'ingredients', 'steps'],
};

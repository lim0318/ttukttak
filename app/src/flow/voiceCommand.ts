export type Command = 'next' | 'prev' | 'replay' | 'timer' | 'pause' | 'play';

// 말 전체가 이 가운데 하나일 때만 명령으로 본다. 주방의 대화 속 "다음에"에 넘어가지 않게 낱말 찾기는 하지 않는다.
const WORDS: Record<Command, string[]> = {
  next: ['다음', '다음단계', '넘겨', '넘어가'],
  prev: ['이전', '이전단계', '뒤로', '앞단계'],
  replay: ['다시', '다시보여', '다시틀어', '한번더'],
  timer: ['타이머', '타이머시작', '타이머켜'],
  pause: ['멈춰', '정지', '일시정지', '스톱', '잠깐'],
  play: ['재생', '계속', '틀어'],
};

export function parseCommand(text: string): Command | null {
  const said = text.replace(/[\s.,!?]/g, '').replace(/^뚝딱아?/, '').replace(/(해줘|해|줘)$/, '');
  return (Object.keys(WORDS) as Command[]).find(command => WORDS[command].includes(said)) ?? null;
}

import { playerHtml } from '../src/player/playerHtml';

function run() {
  const script = /<script id="app">([\s\S]*?)<\/script>/.exec(playerHtml('aaaaaaaaaaa'))![1];
  const calls: unknown[][] = [];
  const messages: unknown[] = [];
  let time = 0;
  let state = 1;
  let tick = () => {};
  let events: any;
  const player = {
    getCurrentTime: () => time,
    getDuration: () => 100,
    seekTo: (s: number) => calls.push(['seek', s]),
    playVideo: () => calls.push(['play']),
    pauseVideo: () => calls.push(['pause']),
    getPlayerState: () => state,
    unloadModule: (name: string) => calls.push(['unload', name]),
  };
  const win: any = { ReactNativeWebView: { postMessage: (m: string) => messages.push(JSON.parse(m)) } };
  const YT = { Player: function (_: string, o: any) { events = o.events; return player; }, PlayerState: { ENDED: 0 } };
  new Function('window', 'YT', 'setInterval', script)(win, YT, (f: () => void) => { tick = f; });
  win.onYouTubeIframeAPIReady();
  events.onReady();
  return {
    win, calls, messages, events,
    setState(s: number) { state = s; },
    at(t: number) { calls.length = 0; time = t; tick(); return calls.filter(c => c[0] === 'seek'); },
  };
}

test('loops the segment with a one second margin', () => {
  const p = run();
  p.win.setSegment(10, 20);
  expect(p.at(15)).toEqual([]);
  expect(p.at(21.2)).toEqual([['seek', 9]]);
  expect(p.at(3)).toEqual([['seek', 9]]);
});
test('looping does not press play again, so the controls stay hidden', () => {
  const p = run();
  p.win.setSegment(10, 20);
  p.at(21.2);
  expect(p.calls.filter(c => c[0] !== 'unload')).toEqual([['seek', 9]]);
  expect(playerHtml('aaaaaaaaaaa')).toContain('controls: 0');
});
test('keeps turning captions off while playing', () => {
  const p = run();
  p.win.setSegment(10, 20);
  p.at(15);
  expect(p.calls.filter(c => c[1] === 'captions')).toHaveLength(1);
});
test('draws the player at desktop size so YouTube overlays stay small', () => {
  expect(playerHtml('aaaaaaaaaaa')).toContain('content="width=1920, minimum-scale=0.1"');
});
test('turns captions off whenever the player loads them', () => {
  const p = run();
  p.calls.length = 0;
  p.events.onApiChange();
  p.events.onStateChange({ data: 1 });
  expect(p.calls.filter(c => c[1] === 'captions')).toHaveLength(2);
});
test('seeks immediately on a new segment and clamps to the video', () => {
  const p = run();
  p.win.setSegment(0, 100);
  expect(p.calls).toContainEqual(['seek', 0]);
});
test('a segment set before ready is applied on ready', () => {
  expect(playerHtml('aaaaaaaaaaa')).toContain('aaaaaaaaaaa');
});
test('replays when the video ends and reports errors', () => {
  const p = run();
  p.win.setSegment(90, 100);
  p.calls.length = 0;
  p.setState(0);
  p.events.onStateChange({ data: 0 });
  expect(p.calls.filter(c => c[0] !== 'unload')).toEqual([['seek', 89], ['play']]);
  p.events.onError({ data: 150 });
  expect(p.messages).toEqual([{ type: 'error', code: 150 }]);
});
test('반복을 끄면 구간 끝에서 멈춘다', () => {
  const p = run();
  p.win.setLoop(false);
  p.win.setSegment(10, 20);
  expect(p.at(21.2)).toEqual([]);
  expect(p.calls.filter(c => c[0] === 'pause')).toHaveLength(1);
});
test('반복이 꺼진 채 끝에서 다시 누르면 구간 처음부터', () => {
  const p = run();
  p.win.setLoop(false);
  p.win.setSegment(10, 20);
  p.at(21.2);
  p.calls.length = 0;
  p.events.onStateChange({ data: 1 });
  expect(p.calls).toContainEqual(['seek', 9]);
  p.calls.length = 0;
  p.events.onStateChange({ data: 0 });
  expect(p.calls.filter(c => c[0] === 'seek')).toEqual([]);
});

import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { BackHandler } from 'react-native';
import Home from '../src/app/(tabs)/index';
import { ApiError } from '../src/api/analyze';
import { fetchPopular, fetchRatings } from '../src/api/community';
import { getRecipe, listRecipes, saveRecipe } from '../src/db/recipes';
import { resetJobs, startJob } from '../src/flow/jobs';
import { cardStat } from '../src/flow/cardStat';

const mockRouter = { push: jest.fn(), setParams: jest.fn() };
const mockDb = {};
let mockParams: { error?: string } = {};
jest.mock('expo-router', () => {
  const { useEffect } = require('react');
  return { useRouter: () => mockRouter, useLocalSearchParams: () => mockParams, useFocusEffect: (cb: () => void) => useEffect(cb, [cb]) };
});
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => mockDb }));
jest.mock('../src/api/call', () => ({ callAnalyze: jest.fn() }));
jest.mock('react-native-webview', () => ({ WebView: () => null }));
jest.mock('../src/api/community', () => ({
  fetchPopular: jest.fn(async () => ({
    items: [
      { videoId: 'b', title: '목살덮밥', channel: '뚝딱이형', ratingAvg: 4.5, ratingCount: 3, saves: 7 },
      { videoId: 'z', title: '마라파스타', channel: '무짜', ratingAvg: 0, ratingCount: 0, saves: 2 },
    ],
    total: 2,
    next: null,
    cuisines: [],
  })),
  markSaved: jest.fn(),
  sendRating: jest.fn(),
  fetchRatings: jest.fn(async () => ({})),
}));
jest.mock('../src/db/shopping', () => ({ listPantry: jest.fn(async () => ['두부']) }));
jest.mock('../src/db/reviews', () => ({
  ...jest.requireActual('../src/db/reviews'),
  reviewStats: jest.fn(async () => ({ a: { avg: 4, count: 2 }, b: { avg: 1, count: 1 } })),
}));
jest.mock('../src/db/meta', () => ({ listStates: jest.fn(async () => ({ b: { favorite: true, have: [] } })), setState: jest.fn() }));
jest.mock('../src/db/recipes', () => ({
  listRecipes: jest.fn(async () => [
    { videoId: 'a', title: '두부부침', channel: '부침채널', createdAt: 3, durationSec: 1, ingredients: [{ name: '두부' }], steps: [] },
    { videoId: 'b', title: '목살덮밥', channel: '뚝딱이형', createdAt: 2, durationSec: 1, ingredients: [{ name: '목살' }], steps: [] },
    { videoId: 'c', title: '콩국수', channel: '국수집', createdAt: 1, durationSec: 1, ingredients: [{ name: '콩' }], steps: [] },
  ]),
  getRecipe: jest.fn(),
  saveRecipe: jest.fn(),
  deleteRecipe: jest.fn(),
}));

test('후기 수는 서버에 있으면 전체, 없으면 내가 남긴 것이다', () => {
  expect(cardStat({ avg: 1, count: 1 }, { ratingAvg: 4.5, ratingCount: 3 })).toEqual({ avg: 4.5, count: 3 });
  expect(cardStat({ avg: 4, count: 2 }, { ratingAvg: 0, ratingCount: 0 })).toEqual({ avg: 4, count: 2 });
  expect(cardStat({ avg: 4, count: 2 }, undefined)).toEqual({ avg: 4, count: 2 });
  expect(cardStat(undefined, undefined)).toBeUndefined();
});

test('내 레시피 카드에는 이름, 채널, 별점, 후기 수가 나온다', async () => {
  await render(<Home />);
  await screen.findByText('(2)');
  screen.getByText('부침채널');
  screen.getByText('4.0');
  screen.getByText('4.5');
  screen.getByText('(3)');
  expect(screen.queryByText('후기 없음')).toBeNull();
});

test('지금 만들 수 있는 요리에만 알약가 붙고, 내 카드에는 하트가 없다', async () => {
  await render(<Home />);
  await screen.findByText('(2)');
  expect(screen.getAllByLabelText('지금 만들 수 있어요')).toHaveLength(1);
  expect(screen.queryByRole('button', { name: /관심 (넣기|빼기)/ })).toBeNull();
});

test('종류는 그림 탭이고, 관심을 누르면 담은 것만 남는다', async () => {
  await render(<Home />);
  await screen.findByText('(2)');
  expect(screen.getByRole('button', { name: '전체' })).toBeSelected();
  await fireEvent.press(screen.getByRole('button', { name: '관심' }));
  expect(screen.queryByRole('button', { name: '두부부침' })).toBeNull();
  screen.getByRole('button', { name: '목살덮밥' });
});

test('인기 요리도 같은 카드이고, 하트로 담고 뺀다', async () => {
  await render(<Home />);
  await screen.findByText('(2)');
  await fireEvent.press(screen.getByRole('button', { name: '인기 요리' }));
  screen.getByRole('button', { name: '인기 요리 마라파스타' });
  screen.getByText('(3)');
  screen.getByRole('button', { name: '내 레시피에 담기' });
  screen.getByRole('button', { name: '내 레시피에서 빼기' });
  expect(screen.queryByLabelText('지금 만들 수 있어요')).toBeNull();
});

const hot = async () => {
  await render(<Home />);
  await screen.findByText('(2)');
  await fireEvent.press(screen.getByRole('button', { name: '인기 요리' }));
};

test('인기 요리를 불러오는 동안은 뼈대만 보이고 없다고 하지 않는다', async () => {
  (fetchPopular as jest.Mock).mockImplementationOnce(() => new Promise(() => {}));
  await hot();
  expect(screen.getAllByTestId('skeleton').length).toBeGreaterThanOrEqual(6);
  expect(screen.queryByText(/인기 요리가 없어요/)).toBeNull();
});

test('인기 요리를 못 불러오면 알려 주고 다시 불러온다', async () => {
  (fetchPopular as jest.Mock).mockResolvedValueOnce(null);
  await hot();
  screen.getByText('인기 요리를 불러오지 못했어요.\n인터넷 연결을 확인해 주세요.');
  await fireEvent.press(screen.getByRole('button', { name: '다시 시도' }));
  await screen.findByRole('button', { name: '인기 요리 마라파스타' });
});

const withRecipes = async (list: unknown[], run: () => Promise<void>) => {
  const original = (listRecipes as jest.Mock).getMockImplementation()!;
  (listRecipes as jest.Mock).mockImplementation(async () => list);
  try {
    await run();
  } finally {
    (listRecipes as jest.Mock).mockImplementation(original);
  }
};

test('레시피가 없는 처음 화면의 인기 요리도 같은 큰 카드다', async () => {
  await withRecipes([], async () => {
    await render(<Home />);
    await screen.findByText('아직 레시피가 없어요');
    await screen.findByRole('button', { name: '인기 요리 마라파스타' });
    screen.getByText('(3)');
    expect(screen.getAllByRole('button', { name: '내 레시피에 담기' })).toHaveLength(2);
  });
});

test('관심을 뺀 레시피는 하트로 담은 것이어도 인기 요리에서 빈 하트다', async () => {
  const mine = (videoId: string, title: string, source?: string) => ({ videoId, title, channel: 'c', createdAt: 1, durationSec: 1, ingredients: [], steps: [], source });
  await withRecipes([mine('b', '목살덮밥'), mine('z', '마라파스타', 'heart')], async () => {
    await render(<Home />);
    await screen.findByText('마라파스타');
    await fireEvent.press(screen.getByRole('button', { name: '인기 요리' }));
    await screen.findByRole('button', { name: '인기 요리 마라파스타' });
    expect(screen.getAllByRole('button', { name: '내 레시피에서 빼기' })).toHaveLength(1);
    screen.getByRole('button', { name: '내 레시피에 담기' });
  });
});

test('나라는 필터에만 있고 홈에는 나라 줄이 없다', async () => {
  (listRecipes as jest.Mock).mockResolvedValueOnce([
    { videoId: 'a', title: '두부부침', channel: 'c', createdAt: 2, durationSec: 1, ingredients: [], steps: [], cuisine: '한식' },
    { videoId: 'b', title: '마파두부', channel: 'c', createdAt: 1, durationSec: 1, ingredients: [], steps: [], cuisine: '중식' },
  ]);
  await render(<Home />);
  await screen.findByText('마파두부');
  expect(screen.queryByRole('button', { name: '중식' })).toBeNull();
});

test('유튜브 링크가 아니라는 안내는 ✕로 닫는다', async () => {
  mockParams = { error: 'not_youtube' };
  await render(<Home />);
  await fireEvent.press(await screen.findByRole('button', { name: '안내 닫기' }));
  expect(mockRouter.setParams).toHaveBeenCalledWith({ error: undefined });
  mockParams = {};
});

describe('가져오기 카드', () => {
  afterEach(() => resetJobs());

  test('주소 대신 영상 사진과 걸리는 시간을 보인다', async () => {
    startJob({} as never, 'vvvvvvvvvvv', () => new Promise(() => {}));
    await render(<Home />);
    await screen.findByText('레시피 정리하는 중');
    screen.getByText('몇 분 걸릴 수 있어요');
    screen.getByTestId('job-photo');
    expect(screen.queryByText(/youtu\.be/)).toBeNull();
  });

  test('다시 해도 안 되는 실패에는 닫기만 있다', async () => {
    startJob({} as never, 'vvvvvvvvvvv', async () => {
      throw new ApiError('daily_limit');
    });
    await render(<Home />);
    await screen.findByText('레시피를 가져오지 못했어요');
    screen.getByRole('button', { name: '닫기' });
    expect(screen.queryByRole('button', { name: '다시 시도' })).toBeNull();
  });
});

test('인기 목록에 없는 요리도 서버의 전체 후기 수를 쓴다', async () => {
  (fetchRatings as jest.Mock).mockResolvedValueOnce({ c: { ratingAvg: 3.5, ratingCount: 9 } });
  await render(<Home />);
  await screen.findByText('(9)');
  screen.getByText('3.5');
  expect(fetchRatings).toHaveBeenLastCalledWith(['a', 'b', 'c']);
});

test('서버에서 받은 채널 그림을 카드에 보이고 레시피에 저장한다', async () => {
  (getRecipe as jest.Mock).mockResolvedValueOnce({ videoId: 'a', title: '두부부침' });
  (fetchRatings as jest.Mock).mockResolvedValueOnce({ a: { ratingAvg: 0, ratingCount: 0, channelImage: 'https://i/img' } });
  await render(<Home />);
  expect((await screen.findByTestId('channel-image')).props.source).toEqual({ uri: 'https://i/img' });
  expect(saveRecipe).toHaveBeenCalledWith(mockDb, expect.objectContaining({ videoId: 'a', channelImage: 'https://i/img' }));
});

test('검색창은 돋보기를 눌러야 나오고, 닫으면 검색어가 지워진다', async () => {
  await render(<Home />);
  await screen.findByRole('button', { name: '콩국수' });
  expect(screen.queryByPlaceholderText('요리 이름이나 재료')).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: '검색' }));
  await fireEvent.changeText(screen.getByPlaceholderText('요리 이름이나 재료'), '목살');
  expect(screen.queryByRole('button', { name: '콩국수' })).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: '검색 닫기' }));
  expect(screen.queryByPlaceholderText('요리 이름이나 재료')).toBeNull();
  screen.getByRole('button', { name: '콩국수' });
});

test('윗줄의 내 레시피 앞에 뚝딱 로고가 있다', async () => {
  await render(<Home />);
  await screen.findByRole('button', { name: '콩국수' });
  screen.getByLabelText('뚝딱');
});

const item = (videoId: string, title: string) => ({ videoId, title, channel: 'c', ratingAvg: 0, ratingCount: 0, saves: 0 });
const atEnd = { nativeEvent: { contentOffset: { y: 900 }, contentSize: { height: 1500 }, layoutMeasurement: { height: 600 } } };

test('인기 요리는 끝까지 내리면 다음 묶음을 붙이고, 겹친 것은 한 번만 보인다', async () => {
  (fetchPopular as jest.Mock)
    .mockResolvedValueOnce({ items: [item('p1', '하나')], total: 3, next: 20, cuisines: [] })
    .mockResolvedValueOnce({ items: [item('p1', '하나'), item('p2', '둘')], total: 3, next: null, cuisines: [] });
  await hot();
  screen.getByText('3개');
  await fireEvent.scroll(screen.getByTestId('home-scroll'), atEnd);
  await screen.findByRole('button', { name: '인기 요리 둘' });
  expect(screen.getAllByRole('button', { name: '인기 요리 하나' })).toHaveLength(1);
  expect(fetchPopular).toHaveBeenLastCalledWith({ offset: 20 });
});

test('다음 묶음을 못 받으면 버튼으로 다시 받는다', async () => {
  (fetchPopular as jest.Mock)
    .mockResolvedValueOnce({ items: [item('p1', '하나')], total: 2, next: 20, cuisines: [] })
    .mockResolvedValueOnce(null)
    .mockResolvedValueOnce({ items: [item('p2', '둘')], total: 2, next: null, cuisines: [] });
  await hot();
  await fireEvent.scroll(screen.getByTestId('home-scroll'), atEnd);
  await fireEvent.press(await screen.findByRole('button', { name: '다시 불러오기' }));
  await screen.findByRole('button', { name: '인기 요리 둘' });
});

test('순서와 종류를 고르면 서버에 그 조건으로 묻는다', async () => {
  await hot();
  await fireEvent.press(screen.getByRole('button', { name: '정렬 인기순' }));
  await fireEvent.press(screen.getByRole('button', { name: '이번 주' }));
  await screen.findByRole('button', { name: '정렬 이번 주' });
  expect(fetchPopular).toHaveBeenLastCalledWith({ sort: 'week' });
  await fireEvent.press(screen.getByRole('button', { name: '밥' }));
  expect(fetchPopular).toHaveBeenLastCalledWith({ sort: 'week', category: '밥' });
});

test('검색을 연 채로 뒤로 가기를 누르면 앱을 나가지 않고 검색을 닫는다', async () => {
  const listen = jest.spyOn(BackHandler, 'addEventListener');
  await render(<Home />);
  await screen.findByText('(2)');
  await fireEvent.press(screen.getByRole('button', { name: '검색' }));
  const back = listen.mock.calls.at(-1)![1] as () => boolean;
  let handled = false;
  await act(async () => void (handled = back()));
  expect(handled).toBe(true);
  expect(screen.queryByRole('button', { name: '검색 닫기' })).toBeNull();
  listen.mockRestore();
});

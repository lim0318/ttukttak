const mockPreview = jest.fn();
const mockSaved = jest.fn();
const mockGet = jest.fn();
const mockSave = jest.fn();
const mockSetState = jest.fn();
const mockStates = jest.fn();
const mockConfirm = jest.fn();
jest.mock('../src/api/analyze', () => ({ fetchPreview: (...a: unknown[]) => mockPreview(...a) }));
jest.mock('../src/api/community', () => ({ markSaved: (...a: unknown[]) => mockSaved(...a) }));
jest.mock('../src/db/recipes', () => ({ getRecipe: (...a: unknown[]) => mockGet(...a), saveRecipe: (...a: unknown[]) => mockSave(...a) }));
jest.mock('../src/db/meta', () => ({ setState: (...a: unknown[]) => mockSetState(...a), listStates: (...a: unknown[]) => mockStates(...a) }));
jest.mock('../src/components/confirmRemove', () => ({ confirmRemove: (...a: unknown[]) => mockConfirm(...a) }));
import { heartPopular } from '../src/flow/popularHeart';
import { currentSnack, hideSnack } from '../src/components/dialogs';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ router: { push: (...a: unknown[]) => mockPush(...a) } }));
afterEach(() => hideSnack());

const item = { videoId: 'AAAAAAAAAAA', title: 't', channel: 'c', ratingAvg: 0, ratingCount: 0, saves: 0 };
beforeEach(() => jest.clearAllMocks());

test('안 담은 인기 요리는 받아 와서 ♡로 저장한다', async () => {
  mockGet.mockResolvedValue(undefined);
  mockPreview.mockResolvedValue({ recipe: { videoId: item.videoId, title: 't' }, stats: {} });
  const after = jest.fn();
  await heartPopular({} as never, item, after);
  expect(mockSave.mock.calls[0][1]).toMatchObject({ videoId: item.videoId, source: 'heart' });
  expect(mockSetState).toHaveBeenCalledWith(expect.anything(), item.videoId, { favorite: true });
  expect(mockSaved).toHaveBeenCalledWith(item.videoId, true);
  expect(after).toHaveBeenCalled();
});

test('♡로 담은 것의 채워진 ♡는 확인 후 뺀다', async () => {
  mockGet.mockResolvedValue({ videoId: item.videoId, source: 'heart' });
  mockStates.mockResolvedValue({ [item.videoId]: { favorite: true } });
  await heartPopular({} as never, item, jest.fn());
  expect(mockConfirm).toHaveBeenCalled();
  expect(mockSave).not.toHaveBeenCalled();
});

test('관심을 뺀 뒤의 빈 ♡는 다시 관심에 넣고, 내 레시피에서 빼지 않는다', async () => {
  mockGet.mockResolvedValue({ videoId: item.videoId, source: 'heart' });
  mockStates.mockResolvedValue({ [item.videoId]: { favorite: false } });
  const after = jest.fn();
  await heartPopular({} as never, item, after);
  expect(mockConfirm).not.toHaveBeenCalled();
  expect(mockSetState).toHaveBeenCalledWith(expect.anything(), item.videoId, { favorite: true });
  expect(currentSnack()?.text).toBe('관심에 넣었어요');
  expect(after).toHaveBeenCalled();
});

test('링크로 가져온 것은 관심만 켜고 끈다', async () => {
  mockGet.mockResolvedValue({ videoId: item.videoId });
  mockStates.mockResolvedValue({ [item.videoId]: { favorite: false } });
  await heartPopular({} as never, item, jest.fn());
  expect(mockSetState).toHaveBeenCalledWith(expect.anything(), item.videoId, { favorite: true });
});

test('받아 오지 못하면 아무것도 저장하지 않는다', async () => {
  mockGet.mockResolvedValue(undefined);
  mockPreview.mockResolvedValue(null);
  await heartPopular({} as never, item, jest.fn());
  expect(mockSave).not.toHaveBeenCalled();
});

test('받아 오는 동안 "담는 중…"이 남아 있고, 담으면 "보기"로 열 수 있다', async () => {
  let give!: (v: unknown) => void;
  mockGet.mockResolvedValue(undefined);
  mockPreview.mockReturnValue(new Promise(resolve => (give = resolve)));
  const running = heartPopular({} as never, item, jest.fn());
  await new Promise(resolve => setImmediate(resolve));
  expect(currentSnack()?.text).toBe('담는 중…');
  // 받는 중에 또 눌러도 한 번만 받는다.
  await heartPopular({} as never, item, jest.fn());
  expect(mockPreview).toHaveBeenCalledTimes(1);
  give({ recipe: { videoId: item.videoId, title: 't' }, stats: {} });
  await running;
  expect(currentSnack()?.text).toBe('내 레시피에 담았어요');
  currentSnack()!.action!.onPress();
  expect(mockPush).toHaveBeenCalledWith('/recipe/AAAAAAAAAAA');
});

test('받아 오지 못하면 담지 못했다고 알리고, 다시 누를 수 있다', async () => {
  mockGet.mockResolvedValue(undefined);
  mockPreview.mockResolvedValue(null);
  await heartPopular({} as never, item, jest.fn());
  expect(currentSnack()?.text).toBe('담지 못했어요. 인터넷을 확인해 주세요.');
  await heartPopular({} as never, item, jest.fn());
  expect(mockPreview).toHaveBeenCalledTimes(2);
});

test('하트를 누르면 손끝에 톡 하는 진동이 온다', async () => {
  const { selectionAsync } = require('expo-haptics');
  selectionAsync.mockClear();
  await heartPopular({} as never, { videoId: 'vib', title: 't' } as never, () => {}).catch(() => {});
  expect(selectionAsync).toHaveBeenCalledTimes(1);
});

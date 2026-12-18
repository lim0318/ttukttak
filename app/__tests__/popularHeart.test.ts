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

test('♡로 담은 것은 확인 후 뺀다', async () => {
  mockGet.mockResolvedValue({ videoId: item.videoId, source: 'heart' });
  await heartPopular({} as never, item, jest.fn());
  expect(mockConfirm).toHaveBeenCalled();
  expect(mockSave).not.toHaveBeenCalled();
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

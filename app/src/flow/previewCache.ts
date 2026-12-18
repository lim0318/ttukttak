import type { Recipe } from '../shared/recipe';

// 미리보기로 연 레시피를 잠깐 기억해 둔다. 요리 화면이 폰에 저장되지 않은 레시피를 열 때 쓴다.
const cache = new Map<string, Recipe>();
export const rememberPreview = (r: Recipe) => void cache.set(r.videoId, r);
export const recallPreview = (videoId: string) => cache.get(videoId) ?? null;

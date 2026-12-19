import type { PopularItem } from '../api/call';
import type { Recipe } from '../shared/recipe';
import { displayName } from '../shared/title';

export const SORTS = ['최근 추가', '최근 본', '별점 높은 순', '이름 순'] as const;
export const RATINGS = ['전체', '4점 이상', '후기 없음'] as const;

export type Filters = {
  sort: (typeof SORTS)[number];
  rating: (typeof RATINGS)[number];
  cookable: boolean;
};

export const NO_FILTERS: Filters = { sort: '최근 추가', rating: '전체', cookable: false };

/** 켜 둔 필터 개수. 나라는 따로 센다. */
export const activeCount = (f: Filters, cuisine = '전체'): number =>
  (f.sort !== NO_FILTERS.sort ? 1 : 0) +
  (f.rating !== '전체' ? 1 : 0) +
  (f.cookable ? 1 : 0) +
  (cuisine !== '전체' ? 1 : 0);

type Context = { ratings: Record<string, number>; viewedAt: Record<string, number | undefined> };

/** 별점으로 거르고 순서를 바꾼다. 나라와 냉장고는 홈에서 따로 거른다. */
export function filterAndSort(recipes: Recipe[], f: Filters, { ratings, viewedAt }: Context): Recipe[] {
  const kept = recipes.filter(r => {
    const stars = ratings[r.videoId];
    if (f.rating === '4점 이상') return stars !== undefined && stars >= 4;
    if (f.rating === '후기 없음') return stars === undefined;
    return true;
  });
  // 같은 값끼리는 원래 순서(최근 추가)를 지킨다.
  const index = new Map(kept.map((r, n) => [r.videoId, n]));
  const by = (a: Recipe, b: Recipe, diff: number) => diff || index.get(a.videoId)! - index.get(b.videoId)!;
  if (f.sort === '최근 본') return [...kept].sort((a, b) => by(a, b, (viewedAt[b.videoId] ?? 0) - (viewedAt[a.videoId] ?? 0)));
  if (f.sort === '별점 높은 순') return [...kept].sort((a, b) => by(a, b, (ratings[b.videoId] ?? 0) - (ratings[a.videoId] ?? 0)));
  if (f.sort === '이름 순') return [...kept].sort((a, b) => by(a, b, displayName(a).localeCompare(displayName(b), 'ko')));
  return kept;
}

export const HOT_SORTS = ['인기순', '별점 높은 순', '많이 담은 순'] as const;
export const HOT_RATINGS = ['전체', '4점 이상'] as const;

/** 인기 요리 모드의 필터. 나라는 홈과 같이 따로 둔다. */
export type HotFilters = {
  sort: (typeof HOT_SORTS)[number];
  rating: (typeof HOT_RATINGS)[number];
  verified: boolean;
};

export const NO_HOT_FILTERS: HotFilters = { sort: '인기순', rating: '전체', verified: false };

export const hotActiveCount = (f: HotFilters, cuisine = '전체'): number =>
  (f.sort !== NO_HOT_FILTERS.sort ? 1 : 0) + (f.rating !== '전체' ? 1 : 0) + (f.verified ? 1 : 0) + (cuisine !== '전체' ? 1 : 0);

/** 인기 요리를 나라, 별점, 확인됨으로 거르고 순서를 바꾼다. 같은 값끼리는 서버가 준 순서(인기순)를 지킨다. */
export function filterPopular(items: PopularItem[], f: HotFilters, cuisine = '전체'): PopularItem[] {
  const kept = items.filter(
    i =>
      (cuisine === '전체' || i.cuisine === cuisine) &&
      (f.rating !== '4점 이상' || (i.ratingCount > 0 && i.ratingAvg >= 4)) &&
      (!f.verified || i.verified),
  );
  const index = new Map(kept.map((i, n) => [i.videoId, n]));
  const by = (a: PopularItem, b: PopularItem, diff: number) => diff || index.get(a.videoId)! - index.get(b.videoId)!;
  if (f.sort === '별점 높은 순') return [...kept].sort((a, b) => by(a, b, (b.ratingCount ? b.ratingAvg : 0) - (a.ratingCount ? a.ratingAvg : 0)));
  if (f.sort === '많이 담은 순') return [...kept].sort((a, b) => by(a, b, b.saves - a.saves));
  return kept;
}

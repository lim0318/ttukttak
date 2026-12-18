import type { PopularItem } from '../api/community';
import { categoryOf } from '../shared/category';

/** 인기 요리를 칩(종류)과 검색어로 거른다. 서버가 준 순서(인기순)를 그대로 지킨다. */
export function popularList(items: PopularItem[], query: string, category: string): PopularItem[] {
  const q = query.replace(/\s/g, '').toLowerCase();
  return items.filter(
    i =>
      (category === '전체' || categoryOf({ category: i.category, dishName: i.title }) === category) &&
      (!q || i.title.replace(/\s/g, '').toLowerCase().includes(q)),
  );
}

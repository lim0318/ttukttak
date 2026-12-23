import { useCallback, useState } from 'react';
import { fetchPopular, type PopularItem } from '../api/community';

/** 인기 요리 목록. items 가 undefined 면 불러오는 중, null 이면 못 받은 것이다. 다시 읽다 실패해도 받아 둔 것은 남긴다. */
export function usePopular() {
  const [items, setItems] = useState<PopularItem[] | null | undefined>(undefined);
  const load = useCallback(() => {
    fetchPopular().then(next => setItems(before => next ?? before ?? null));
  }, []);
  const retry = useCallback(() => {
    setItems(undefined);
    load();
  }, [load]);
  return { items, load, retry };
}

import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchPopular, type PopularPage, type PopularQuery } from '../api/community';

/** 화면에 다시 왔을 때 이만큼 지났으면 처음부터 다시 받는다. 그 전에는 내려 둔 목록을 그대로 둔다. */
const STALE_MS = 600_000;

/**
 * 인기 요리를 20개씩 받는다. items 가 undefined 면 불러오는 중, null 이면 못 받은 것이다.
 * 조건이 바뀌면 처음부터 받고, 늦게 온 예전 조건의 답은 버린다.
 */
export function usePopular(query: PopularQuery = {}) {
  const key = JSON.stringify(query);
  const [state, setState] = useState<{ key: string; page: PopularPage | null; failed?: boolean }>();
  const seq = useRef(0);
  const got = useRef<{ key: string; at: number }>(undefined);
  const busy = useRef(false);

  const first = useCallback(() => {
    const mine = ++seq.current;
    busy.current = false;
    fetchPopular(JSON.parse(key)).then(page => {
      if (mine !== seq.current) return;
      // 못 받은 것은 at 을 0 으로 두어 화면에 다시 오면 바로 받는다.
      got.current = { key, at: page ? Date.now() : 0 };
      // 다시 읽다 실패해도 같은 조건으로 받아 둔 것은 남긴다.
      setState(before => (page || before?.key !== key || !before.page ? { key, page } : before));
    });
  }, [key]);

  useEffect(() => first(), [first]);

  const load = useCallback(() => {
    if (got.current?.key === key && Date.now() - got.current.at >= STALE_MS) first();
  }, [key, first]);

  const retry = useCallback(() => {
    setState(undefined);
    first();
  }, [first]);

  const page = state?.key === key ? state.page : undefined;
  const moreFailed = state?.key === key && !!state.failed;

  /** 다음 20개. 받는 중이거나 끝이면 아무것도 하지 않는다. */
  const more = useCallback(() => {
    if (!page || page.next === null || busy.current) return;
    busy.current = true;
    const mine = seq.current;
    setState({ key, page });
    fetchPopular({ ...JSON.parse(key), offset: page.next }).then(next => {
      if (mine !== seq.current) return;
      busy.current = false;
      if (!next) return setState({ key, page, failed: true });
      // 그사이 순위가 바뀌어 겹쳐 온 것은 뺀다.
      const have = new Set(page.items.map(i => i.videoId));
      setState({ key, page: { ...next, items: [...page.items, ...next.items.filter(i => !have.has(i.videoId))] } });
    });
  }, [key, page]);

  /** 서버에서 지운 것을 받아 둔 목록에서도 뺀다. 다음 묶음의 시작 자리도 하나 당긴다. */
  const remove = useCallback((videoId: string) => {
    setState(s => {
      if (!s?.page?.items.some(i => i.videoId === videoId)) return s;
      const { items, total, next } = s.page;
      return { ...s, page: { ...s.page, items: items.filter(i => i.videoId !== videoId), total: total - 1, next: next === null ? null : next - 1 } };
    });
  }, []);

  return {
    remove,
    items: page === undefined ? undefined : page === null ? null : page.items,
    total: page?.total ?? 0,
    cuisines: page?.cuisines ?? [],
    hasMore: !!page && page.next !== null,
    moreFailed,
    load,
    retry,
    more,
  };
}

/** 끝에서 이만큼 남으면 다음 묶음을 받는다. */
export const nearEnd = (e: { nativeEvent: { contentOffset: { y: number }; contentSize: { height: number }; layoutMeasurement: { height: number } } }) =>
  e.nativeEvent.contentSize.height - e.nativeEvent.layoutMeasurement.height - e.nativeEvent.contentOffset.y < 600;

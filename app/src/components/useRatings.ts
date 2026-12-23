import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { fetchRatings, type ServerRating } from '../api/community';

// 화면에 올 때마다 서버를 부르지 않는다. 같은 목록은 이 시간 안에는 다시 묻지 않는다.
const FRESH_MS = 5 * 60_000;

/** 내 레시피들의 전체 평점. 못 받으면 가진 것을 그대로 두고 다음에 다시 묻는다. */
export function useRatings(videoIds: string[]): Record<string, ServerRating> {
  const [items, setItems] = useState<Record<string, ServerRating>>({});
  const asked = useRef({ key: '', at: 0 });
  const key = [...videoIds].sort().join(',');
  useFocusEffect(
    useCallback(() => {
      if (!key || (asked.current.key === key && Date.now() - asked.current.at < FRESH_MS)) return;
      asked.current = { key, at: Date.now() };
      fetchRatings(key.split(',')).then(next => {
        if (next) setItems(next);
        else asked.current.at = 0;
      });
    }, [key]),
  );
  return items;
}

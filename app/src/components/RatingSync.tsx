import { useSQLiteContext } from 'expo-sqlite';
import { useSegments } from 'expo-router';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { flushRatings } from '../flow/ratingSync';

// 못 보낸 별점은 앱을 켤 때, 다시 앞으로 올 때, 화면을 옮길 때(레시피를 지운 뒤 등) 다시 보낸다.
export default function RatingSync() {
  const db = useSQLiteContext();
  const where = useSegments().join('/');
  useEffect(() => {
    void flushRatings(db);
    const sub = AppState.addEventListener('change', s => s === 'active' && void flushRatings(db));
    return () => sub.remove();
  }, [db, where]);
  return null;
}

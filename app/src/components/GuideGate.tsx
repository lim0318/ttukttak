import { useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect } from 'react';
import { getSettings, setSetting } from '../db/meta';
import { listRecipes } from '../db/recipes';

// 처음 로그인해 레시피가 하나도 없으면 안내를 한 번 연다.
export default function GuideGate() {
  const db = useSQLiteContext();
  const router = useRouter();
  useEffect(() => {
    (async () => {
      if ((await getSettings(db)).guideSeen) return;
      await setSetting(db, 'guideSeen', true);
      if ((await listRecipes(db)).length === 0) router.push('/guide');
    })().catch(() => {});
  }, [db, router]);
  return null;
}

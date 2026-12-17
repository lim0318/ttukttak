import { Stack, useRouter } from 'expo-router';
import { SQLiteProvider, type SQLiteDatabase } from 'expo-sqlite';
import { ShareIntentProvider, useShareIntentContext } from 'expo-share-intent';
import { useEffect } from 'react';
import { initDb } from '../db/recipes';
import { seedSamples } from '../dev/seed';
import { routeForShare } from '../flow/share';

async function setUp(db: SQLiteDatabase) {
  await initDb(db);
  await seedSamples(db);
}

function ShareHandler() {
  const router = useRouter();
  const { hasShareIntent, shareIntent, resetShareIntent } = useShareIntentContext();
  useEffect(() => {
    if (!hasShareIntent) return;
    router.push(routeForShare(shareIntent.webUrl ?? shareIntent.text ?? ''));
    resetShareIntent();
  }, [hasShareIntent, shareIntent, resetShareIntent, router]);
  return null;
}

export default function Layout() {
  return (
    <ShareIntentProvider>
      <SQLiteProvider databaseName="ttukttak.db" onInit={setUp}>
        <Stack>
          <Stack.Screen name="index" options={{ title: '뚝딱' }} />
          <Stack.Screen name="analyze/[videoId]" options={{ title: '영상 분석' }} />
          <Stack.Screen name="recipe/[videoId]" options={{ title: '레시피' }} />
          <Stack.Screen name="cook/[videoId]" options={{ title: '요리 중' }} />
        </Stack>
        <ShareHandler />
      </SQLiteProvider>
    </ShareIntentProvider>
  );
}

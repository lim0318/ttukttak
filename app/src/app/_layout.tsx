import { useFonts } from 'expo-font';
import { Stack, useRouter } from 'expo-router';
import { SQLiteProvider, type SQLiteDatabase } from 'expo-sqlite';
import { ShareIntentProvider, useShareIntentContext } from 'expo-share-intent';
import { useEffect } from 'react';
import { StatusBar } from 'react-native';
import { useAuthState } from '../api/auth';
import DialogHost from '../components/dialogs';
import LoginScreen from '../components/LoginScreen';
import { initDb } from '../db/recipes';
import { seedSamples } from '../dev/seed';
import { routeForShare } from '../flow/share';
import { C, F, FONTS } from '../theme';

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
  const [loaded, error] = useFonts(FONTS);
  const auth = useAuthState();
  if ((!loaded && !error) || auth === 'loading') return null;
  return (
    <ShareIntentProvider>
      <StatusBar barStyle={auth === 'in' ? 'dark-content' : 'light-content'} />
      {auth === 'out' ? (
        <LoginScreen />
      ) : (
      <SQLiteProvider databaseName="ttukttak.db" onInit={setUp}>
        <Stack
          screenOptions={{
            headerShadowVisible: false,
            headerStyle: { backgroundColor: C.page },
            headerTintColor: C.ink,
            headerTitleStyle: { fontFamily: F.sb },
            contentStyle: { backgroundColor: C.bg },
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="settings" options={{ headerShown: false }} />
          <Stack.Screen name="admin" options={{ title: '운영', headerTitleAlign: 'center' }} />
          <Stack.Screen name="admin/import" options={{ title: '레시피 넣기', headerTitleAlign: 'center' }} />
          <Stack.Screen name="admin/[videoId]" options={{ title: '', headerTitleAlign: 'center' }} />
          <Stack.Screen name="search" options={{ title: '유튜브에서 찾기', headerTitleAlign: 'center' }} />
          <Stack.Screen name="analyze/[videoId]" options={{ title: '가져오기' }} />
          <Stack.Screen name="recipe/[videoId]" options={{ title: '레시피', headerTitleAlign: 'center' }} />
          <Stack.Screen name="review/[videoId]" options={{ headerShown: false }} />
          <Stack.Screen name="cook/[videoId]" options={{ title: '' }} />
        </Stack>
        <ShareHandler />
      </SQLiteProvider>
      )}
      <DialogHost />
    </ShareIntentProvider>
  );
}

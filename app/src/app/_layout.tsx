import { useFonts } from 'expo-font';
import { Stack, useRouter, useSegments } from 'expo-router';
import { SQLiteProvider, type SQLiteDatabase } from 'expo-sqlite';
import { ShareIntentProvider, useShareIntentContext } from 'expo-share-intent';
import { useEffect, useSyncExternalStore } from 'react';
import { StatusBar } from 'react-native';
import { useAuthState } from '../api/auth';
import DialogHost from '../components/dialogs';
import Intro from '../components/Intro';
import LoginScreen from '../components/LoginScreen';
import RatingSync from '../components/RatingSync';
import GuideGate from '../components/GuideGate';
import { bottomSpace } from '../flow/bottomSpace';
import { useFooter } from '../flow/footer';
import { getTimers, subscribeTimers } from '../flow/timers';
import TimerStrip from '../components/TimerStrip';
import { initDb } from '../db/recipes';
import { seedSamples } from '../dev/seed';
import { routeForShare } from '../flow/share';
import { C, DARK, F, FONTS } from '../theme';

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

// 확인 창·메뉴·스낵바는 화면 위에 한 번만 둔다. 스낵바 높이는 지금 화면에 맞춘다.
function Overlays() {
  const timers = useSyncExternalStore(subscribeTimers, getTimers);
  const space = bottomSpace(useSegments(), timers.length, useFooter());
  return (
    <>
      {space.strip !== null && <TimerStrip bottom={space.strip} right={space.stripRight} />}
      <DialogHost lift={space.snack} inverse={space.inverse} />
    </>
  );
}

export default function Layout() {
  const [loaded, error] = useFonts(FONTS);
  const auth = useAuthState();
  if ((!loaded && !error) || auth === 'loading') return null;
  return (
    <ShareIntentProvider>
      <StatusBar barStyle="dark-content" />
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
          <Stack.Screen name="guide" options={{ headerShown: false }} />
          <Stack.Screen name="settings" options={{ title: '설정', headerTitleAlign: 'center' }} />
          <Stack.Screen name="admin" options={{ title: '운영', headerTitleAlign: 'center' }} />
          <Stack.Screen name="admin/import" options={{ title: '레시피 넣기', headerTitleAlign: 'center' }} />
          <Stack.Screen name="admin/[videoId]" options={{ title: '', headerTitleAlign: 'center' }} />
          <Stack.Screen name="search" options={{ title: '유튜브에서 찾기', headerTitleAlign: 'center' }} />
          <Stack.Screen name="analyze/[videoId]" options={{ title: '가져오기', headerTitleAlign: 'center' }} />
          <Stack.Screen name="recipe/[videoId]" options={{ title: '레시피', headerTitleAlign: 'center' }} />
          <Stack.Screen name="user/[uid]" options={{ title: '후기 모음', headerTitleAlign: 'center' }} />
          <Stack.Screen name="privacy" options={{ title: '개인정보 처리방침', headerTitleAlign: 'center' }} />
          <Stack.Screen name="profile-edit" options={{ title: '프로필 수정', headerTitleAlign: 'center' }} />
          <Stack.Screen name="review/[videoId]" options={{ title: '후기', headerTitleAlign: 'center' }} />
          <Stack.Screen name="cook/[videoId]" options={{ headerShown: false, contentStyle: { backgroundColor: DARK.bg } }} />
          <Stack.Screen name="done/[videoId]" options={{ headerShown: false }} />
        </Stack>
        <ShareHandler />
        <RatingSync />
        <GuideGate />
      </SQLiteProvider>
      )}
      <Overlays />
      <Intro />
    </ShareIntentProvider>
  );
}

import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { fetchUserReviews, type DishReview } from '../../api/community';
import { FadeImage, Press } from '../../components/motion';
import { day, starText } from '../../components/Reviews';
import { C, F, FS, R, S, thumb } from '../../theme';

// 한 사람이 남긴 후기들. 누르면 그 요리의 레시피로 간다.
export default function UserScreen() {
  const { uid } = useLocalSearchParams<{ uid: string }>();
  const router = useRouter();
  // undefined 는 불러오는 중, null 은 실패다.
  const [data, setData] = useState<{ name: string; items: DishReview[] } | null | undefined>();
  useEffect(() => {
    fetchUserReviews(uid).then(setData);
  }, [uid]);

  return (
    <SafeAreaView style={styles.screen} edges={['bottom']}>
      <Stack.Screen options={{ title: '후기 모음' }} />
      <ScrollView contentContainerStyle={styles.content}>
        {data === null ? <Text style={styles.empty}>{'후기를 불러오지 못했어요.\n인터넷 연결을 확인해 주세요.'}</Text> : null}
        {data ? (
          <>
            <View style={styles.who}>
              <View style={styles.avatar}>
                <Text style={styles.initial}>{data.name.slice(0, 1)}</Text>
              </View>
              <View>
                <Text style={styles.name}>{data.name}</Text>
                <Text style={styles.sub}>{`후기 ${data.items.length}개`}</Text>
              </View>
            </View>
            {data.items.map(r => (
              <Press key={r.id} scaleTo={0.98} accessibilityRole="button" accessibilityLabel={r.dish} style={styles.row} onPress={() => router.push(`/recipe/${r.videoId}`)}>
                <FadeImage style={styles.photo} source={{ uri: thumb(r.videoId) }} />
                <View style={styles.flex}>
                  <Text style={styles.dish} numberOfLines={1}>{r.dish}</Text>
                  <Text style={styles.sub}>
                    <Text style={styles.stars}>{starText(r.stars)}</Text>
                    {`  ${day(r.createdAt)}`}
                  </Text>
                  {r.text ? <Text style={styles.text}>{r.text}</Text> : null}
                </View>
              </Press>
            ))}
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.page },
  content: { paddingHorizontal: S.page, paddingTop: 8, paddingBottom: 32 },
  who: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: R.xl, backgroundColor: C.group, marginBottom: 8 },
  avatar: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: C.bg },
  initial: { fontSize: FS.large, fontFamily: F.b, color: C.sub },
  name: { fontSize: FS.large, fontFamily: F.b, color: C.ink },
  row: { flexDirection: 'row', gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.line },
  photo: { width: 72, height: 41, borderRadius: R.sm, backgroundColor: C.band },
  flex: { flex: 1, gap: 3 },
  dish: { fontSize: FS.lead, fontFamily: F.b, color: C.ink },
  sub: { fontSize: FS.small, fontFamily: F.r, color: C.sub },
  stars: { color: C.star },
  text: { fontSize: FS.body, lineHeight: 21, fontFamily: F.r, color: C.ink },
  empty: { marginTop: 40, textAlign: 'center', fontSize: FS.body, lineHeight: 23, fontFamily: F.r, color: C.sub },
});

import { useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import TopBar from '../../components/TopBar';
import Card from '../../components/Card';
import Reviews from '../../components/Reviews';
import { getRecipe } from '../../db/recipes';
import { averageStars, listReviews, type Review } from '../../db/reviews';
import { sendRating } from '../../api/community';
import { channelLabel } from '../../shared/channel';
import { displayName } from '../../shared/title';
import { C, F, FS } from '../../theme';

export default function ReviewScreen() {
  const { videoId } = useLocalSearchParams<{ videoId: string }>();
  const db = useSQLiteContext();
  const [name, setName] = useState('');
  const [channel, setChannel] = useState('');
  const [reviews, setReviews] = useState<Review[]>([]);

  const load = useCallback(() => {
    listReviews(db, videoId).then(setReviews);
  }, [db, videoId]);

  // 후기를 남기거나 고치면 별점 평균을 서버에도 올린다(글은 올리지 않는다).
  const changed = useCallback(() => {
    listReviews(db, videoId).then(list => {
      setReviews(list);
      if (list.length) sendRating(videoId, averageStars(list));
    });
  }, [db, videoId]);

  useEffect(() => {
    getRecipe(db, videoId).then(r => {
      setName(r ? displayName(r) : '');
      setChannel(r ? channelLabel(r.channel) : '');
    });
    load();
  }, [db, videoId, load]);

  return (
    <SafeAreaView style={styles.screen} edges={['bottom']}>
      <TopBar back title="후기" />
      {/* 키보드가 올라오면 쓰는 칸이 가려지지 않게 화면을 줄인다. */}
      <KeyboardAvoidingView style={styles.screen} behavior="padding">
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Card>
            <View style={styles.recipe}>
              <Text style={styles.name} numberOfLines={2}>{name}</Text>
              <Text style={styles.channel} numberOfLines={1}>{channel}</Text>
            </View>
            <Reviews db={db} videoId={videoId} reviews={reviews} onChange={changed} />
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.page },
  content: { paddingTop: 8, paddingBottom: 32 },
  recipe: { marginBottom: 14, gap: 2, alignItems: 'center' },
  name: { fontSize: FS.lead, fontFamily: F.b, color: C.ink, textAlign: 'center' },
  channel: { fontSize: FS.caption, fontFamily: F.r, color: C.sub, textAlign: 'center' },
  title: { paddingHorizontal: 16, marginBottom: 10, fontSize: FS.title, fontFamily: F.b, color: C.ink },
});

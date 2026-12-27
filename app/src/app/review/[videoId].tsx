import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Reviews from '../../components/Reviews';
import { getRecipe } from '../../db/recipes';
import { averageStars, blockUser, listBlocked, listReviews, type Review } from '../../db/reviews';
import { getSettings } from '../../db/meta';
import { myUid } from '../../api/auth';
import { fetchRatings, fetchVideoReviews, reportReview, type NamedReview, type ServerRating } from '../../api/community';
import { showConfirm, showMenu, showSnack } from '../../components/dialogs';
import { queueRating } from '../../flow/ratingSync';
import { channelLabel } from '../../shared/channel';
import { displayName } from '../../shared/title';
import { C, F, FS, S } from '../../theme';

export default function ReviewScreen() {
  const { videoId } = useLocalSearchParams<{ videoId: string }>();
  const db = useSQLiteContext();
  const router = useRouter();
  const [nick, setNick] = useState('');
  const [others, setOthers] = useState<NamedReview[]>([]);
  const [total, setTotal] = useState<ServerRating | undefined>();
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
      // 후기를 다 지우면 0 을 보내 서버의 내 별점도 거둔다.
      void queueRating(db, videoId, averageStars(list));
    });
  }, [db, videoId]);

  useEffect(() => {
    getRecipe(db, videoId).then(r => {
      setName(r ? displayName(r) : '');
      setChannel(r ? channelLabel(r.channel) : '');
    });
    load();
  }, [db, videoId, load]);

  useEffect(() => {
    getSettings(db).then(v => setNick(v.name));
    Promise.all([fetchVideoReviews(videoId), listBlocked(db)]).then(([list, blocked]) => {
      const me = myUid();
      setOthers((list ?? []).filter(r => r.uid !== me && !blocked.includes(r.uid)));
    });
    fetchRatings([videoId]).then(r => setTotal(r?.[videoId]));
  }, [db, videoId]);

  const otherMenu = (review: NamedReview) =>
    showMenu({
      title: review.name,
      items: [
        {
          label: '신고',
          icon: 'flag',
          onPress: () =>
            showConfirm({
              title: '이 후기를 신고할까요?',
              message: '욕설, 광고, 요리와 상관없는 글을 신고해 주세요.',
              confirmLabel: '신고',
              onConfirm: () => reportReview(review.uid, review.id).then(ok => showSnack(ok ? '신고했어요' : '신고하지 못했어요. 인터넷 연결을 확인해 주세요.')),
            }),
        },
        {
          label: '이 사람 숨기기',
          icon: 'x',
          onPress: () =>
            blockUser(db, review.uid).then(() => {
              setOthers(list => list.filter(r => r.uid !== review.uid));
              showSnack('이 사람의 후기를 숨겼어요');
            }),
        },
      ],
    });

  return (
    <SafeAreaView style={styles.screen} edges={['bottom']}>
      {/* 키보드가 올라오면 쓰는 칸이 가려지지 않게 화면을 줄인다. */}
      <KeyboardAvoidingView style={styles.screen} behavior="padding">
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.recipe}>
            <Text style={styles.name} numberOfLines={2}>{name}</Text>
            <Text style={styles.channel} numberOfLines={1}>{channel}</Text>
          </View>
          {total && total.ratingCount > 0 ? <Text style={styles.total}>{`★ 전체 평균 ${total.ratingAvg.toFixed(1)} (${total.ratingCount})`}</Text> : null}
          <Reviews
            db={db}
            videoId={videoId}
            reviews={reviews}
            onChange={changed}
            name={nick || '요리사'}
            others={others}
            onUser={uid => router.push(`/user/${uid}`)}
            onMine={() => myUid() && router.push(`/user/${myUid()}`)}
            onOtherMore={otherMenu}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.page },
  content: { paddingTop: 8, paddingBottom: 32, paddingHorizontal: S.page },
  total: { marginBottom: 12, textAlign: 'center', fontSize: FS.body, fontFamily: F.b, color: C.ink },
  recipe: { marginBottom: 14, gap: 2, alignItems: 'center' },
  name: { fontSize: FS.lead, fontFamily: F.b, color: C.ink, textAlign: 'center' },
  channel: { fontSize: FS.caption, fontFamily: F.r, color: C.sub, textAlign: 'center' },
});

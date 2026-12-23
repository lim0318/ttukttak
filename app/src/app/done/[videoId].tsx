import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Image, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { sendRating } from '../../api/community';
import Button from '../../components/Button';
import { showSnack } from '../../components/dialogs';
import { CATEGORY_ICONS } from '../../components/categoryIcon';
import Icon from '../../components/Icon';
import { FadeImage } from '../../components/motion';
import { StarPicker } from '../../components/Reviews';
import { getRecipe } from '../../db/recipes';
import { addReview, averageStars, listReviews } from '../../db/reviews';
import { recallPreview } from '../../flow/previewCache';
import type { Recipe } from '../../shared/recipe';
import { displayName } from '../../shared/title';
import { C, F, FS, R, S, field, thumb } from '../../theme';
import MultilineInput from '../../components/MultilineInput';

// 마지막 단계에서 "다 만들었어요"를 누르면 오는 화면. 담은 레시피면 바로 별점을 남길 수 있다.
export default function Done() {
  const { videoId } = useLocalSearchParams<{ videoId: string }>();
  const db = useSQLiteContext();
  const router = useRouter();
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  // 담지 않은 미리보기는 후기를 둘 곳이 없어 묻지 않는다.
  const [mine, setMine] = useState(false);
  const [stars, setStars] = useState(0);
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getRecipe(db, videoId).then(r => {
      setMine(!!r);
      setRecipe(r ?? recallPreview(videoId));
    });
  }, [db, videoId]);

  const leave = () => router.back();
  const save = async () => {
    setSaving(true);
    await addReview(db, videoId, stars, text);
    // 서버에는 글 없이 별점 평균만 올린다.
    sendRating(videoId, averageStars(await listReviews(db, videoId)));
    showSnack('후기를 남겼어요');
    leave();
  };

  return (
    <SafeAreaView style={styles.screen}>
      {!mine && (
        <Pressable accessibilityRole="button" accessibilityLabel="닫기" hitSlop={10} style={styles.close} onPress={leave}>
          <Icon name="x" size={24} color={C.ink} />
        </Pressable>
      )}
      {recipe && (
        <KeyboardAvoidingView style={styles.screen} behavior="padding">
          <ScrollView contentContainerStyle={[styles.content, mine && styles.contentTop]} keyboardShouldPersistTaps="handled">
            <Image accessibilityIgnoresInvertColors source={CATEGORY_ICONS['밥']} style={styles.icon} />
            <Text style={styles.title}>다 만들었어요</Text>
            <Text style={styles.sub}>{`${displayName(recipe)}, 맛있게 드세요`}</Text>
            <FadeImage style={styles.photo} source={{ uri: thumb(videoId) }} />
            {mine && (
              <>
                <Text style={styles.ask}>어땠어요?</Text>
                <StarPicker stars={stars} onPick={setStars} />
                <MultilineInput
                  style={styles.input}
                  placeholder="다음엔 어떻게 만들지 적어 두세요"
                  placeholderTextColor={C.sub}
                  value={text}
                  onChangeText={setText}
                />
              </>
            )}
          </ScrollView>
          {mine && (
            <View style={styles.foot}>
              <Button kind="accent" title="후기 남기기" size="xl" disabled={stars === 0 || saving} onPress={save} />
              <Pressable accessibilityRole="button" accessibilityLabel="건너뛰기" hitSlop={8} style={styles.skip} onPress={leave}>
                <Text style={styles.skipText}>건너뛰기</Text>
              </Pressable>
            </View>
          )}
        </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.page },
  icon: { width: 84, height: 84, alignSelf: 'center' },
  close: { alignSelf: 'flex-start', paddingHorizontal: S.page, paddingVertical: 12 },
  content: { paddingHorizontal: 20, paddingBottom: 16, gap: 10 },
  contentTop: { paddingTop: 28 },
  title: { fontSize: FS.display, fontFamily: F.b, color: C.ink, textAlign: 'center' },
  sub: { fontSize: FS.body, fontFamily: F.r, color: C.sub, textAlign: 'center' },
  photo: { width: '100%', aspectRatio: 16 / 9, marginTop: 6, borderRadius: 18, backgroundColor: C.band },
  ask: { marginTop: 16, fontSize: FS.lead, fontFamily: F.b, color: C.ink, textAlign: 'center' },
  input: { minHeight: 90, padding: 12, textAlignVertical: 'top', ...field, fontSize: FS.body, fontFamily: F.r, color: C.ink },
  foot: { paddingHorizontal: S.page, paddingTop: 8, paddingBottom: 8, gap: 4 },
  skip: { alignSelf: 'center', paddingVertical: 10, paddingHorizontal: 16 },
  skipText: { fontSize: FS.body, fontFamily: F.b, color: C.sub },
});

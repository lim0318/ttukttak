import * as ImagePicker from 'expo-image-picker';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Button from '../../components/Button';
import Card from '../../components/Card';
import Icon from '../../components/Icon';
import Segmented from '../../components/Segmented';
import RecipeCell from '../../components/RecipeCell';
import { day, starText } from '../../components/Reviews';
import { useTabSpace } from '../../components/TabBar';
import { channelLabel } from '../../shared/channel';
import TopBar from '../../components/TopBar';
import { getSettings, listStates, setSetting } from '../../db/meta';
import { listRecipes } from '../../db/recipes';
import { averageStars, listAllReviews, type Review } from '../../db/reviews';
import type { Recipe } from '../../shared/recipe';
import { publishProfile, useProfile } from '../../flow/profile';
import { displayName } from '../../shared/title';
import { C, F, thumb, FS, R } from '../../theme';
import { FadeImage } from '../../components/motion';

const TABS = ['내 후기', '관심'];

export default function Profile() {
  const db = useSQLiteContext();
  const router = useRouter();
  const space = useTabSpace();
  const { name, photo } = useProfile();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [tab, setTab] = useState(TABS[0]);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [favorites, setFavorites] = useState<string[]>([]);

  useFocusEffect(
    useCallback(() => {
      getSettings(db).then(s => publishProfile({ name: s.name, photo: s.photo }));
      listRecipes(db).then(setRecipes);
      listAllReviews(db).then(setReviews);
      listStates(db).then(states => setFavorites(Object.keys(states).filter(id => states[id].favorite)));
    }, [db]),
  );

  const save = async () => {
    const next = draft.trim();
    await setSetting(db, 'name', next);
    publishProfile({ name: next, photo });
    setEditing(false);
  };

  // 사진은 정사각형으로 잘라 작게 줄인 뒤 글자로 바꿔 휴대폰 안에 저장한다.
  const pickPhoto = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.4,
      base64: true,
    });
    const asset = result.canceled ? null : result.assets[0];
    if (!asset?.base64) return;
    const uri = `data:image/jpeg;base64,${asset.base64}`;
    await setSetting(db, 'photo', uri);
    publishProfile({ name, photo: uri });
  };

  const byId = (id: string) => recipes.find(r => r.videoId === id);
  const liked = favorites.map(byId).filter((r): r is Recipe => !!r);
  const mine = reviews.filter(r => byId(r.videoId));

  const stars: Record<string, number> = {};
  for (const id of new Set(mine.map(r => r.videoId))) stars[id] = averageStars(mine.filter(r => r.videoId === id));

  return (
    <View style={styles.screen}>
      <TopBar
        title="내 프로필"
        right={
          <Pressable accessibilityRole="button" accessibilityLabel="설정" hitSlop={10} onPress={() => router.push('/settings')}>
            <Icon name="gear" size={28} color={C.ink} />
          </Pressable>
        }
      />
      <ScrollView contentContainerStyle={{ paddingTop: 8, paddingBottom: space }} keyboardShouldPersistTaps="handled">
        <Card>
          <View style={styles.who}>
            <Pressable accessibilityRole="button" accessibilityLabel="프로필 사진 바꾸기" onPress={pickPhoto}>
              <View style={styles.avatar}>
                {photo ? <FadeImage style={styles.avatarImage} source={{ uri: photo }} /> : <Icon name="user" size={38} weight="fill" color={C.bg} />}
              </View>
              <View style={styles.camera}>
                <Icon name="camera" size={13} weight="fill" color={C.onAcc} />
              </View>
            </Pressable>
          </View>
          <Text style={[styles.nick, !name && styles.nickEmpty]}>{name || '이름을 정해 주세요'}</Text>
          {editing && (
            <TextInput
              style={styles.input}
              value={draft}
              onChangeText={setDraft}
              placeholder="이름"
              placeholderTextColor={C.sub}
              maxLength={20}
              autoFocus
            />
          )}
          <Button
            kind="sub"
            title={editing ? '저장' : '프로필 수정'}
            style={styles.edit}
            onPress={() => (editing ? save() : (setDraft(name), setEditing(true)))}
          />
        </Card>
        <Segmented options={TABS} selected={tab} onSelect={setTab} counts={{ '내 후기': mine.length, 관심: liked.length }} />
        {tab === '내 후기' &&
          (mine.length === 0 ? (
            <Text style={styles.empty}>레시피 화면에서 별점을 눌러 후기를 남겨 보세요.</Text>
          ) : (
            <Card>
              {mine.map((r, n) => {
                const last = n === mine.length - 1;
                const recipe = byId(r.videoId)!;
                return (
                  <Pressable key={r.id} accessibilityRole="button" style={[styles.row, n === 0 && styles.first, last && styles.last]} onPress={() => router.push(`/review/${r.videoId}`)}>
                    <FadeImage style={styles.rowPhoto} source={{ uri: thumb(r.videoId) }} />
                    <View style={styles.flex}>
                      <Text style={styles.rowTop}>
                        <Text style={styles.stars}>{starText(r.stars)}</Text>
                        {`  ${day(r.createdAt)}`}
                      </Text>
                      <Text style={styles.rowTitle} numberOfLines={1}>{displayName(recipe)}</Text>
                      <Text style={styles.channel} numberOfLines={1}>{channelLabel(recipe.channel)}</Text>
                      {r.text ? <Text style={styles.rowText}>{r.text}</Text> : null}
                    </View>
                  </Pressable>
                );
              })}
            </Card>
          ))}
        {tab === '관심' &&
          (liked.length === 0 ? (
            <Text style={styles.empty}>레시피 화면에서 하트를 누르면 여기에 모여요.</Text>
          ) : (
            <View style={styles.grid}>
              {liked.map(r => (
                <RecipeCell
                  key={r.videoId}
                  recipe={r}
                  stars={stars[r.videoId]}
                  onPress={() => router.push(`/recipe/${r.videoId}`)}
                  onLongPress={() => {}}
                />
              ))}
            </View>
          ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.page },
  flex: { flex: 1 },
  who: { alignItems: 'center' },
  nick: { marginTop: 10, marginBottom: 12, textAlign: 'center', fontSize: FS.title, fontFamily: F.b, color: C.ink },
  nickEmpty: { fontFamily: F.r, color: C.sub },
  avatar: { width: 78, height: 78, borderRadius: 39, overflow: 'hidden', backgroundColor: C.sub, alignItems: 'center', justifyContent: 'center' },
  avatarImage: { width: '100%', height: '100%' },
  camera: { position: 'absolute', right: -2, bottom: -2, width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: C.acc, borderWidth: 2, borderColor: C.bg },
  input: { marginTop: 12, fontSize: FS.lead, fontFamily: F.b, color: C.ink, borderBottomWidth: 1, borderBottomColor: C.ink, paddingVertical: 4 },
  edit: { marginTop: 12 },
  row: { flexDirection: 'row', gap: 12, paddingVertical: 11, borderTopWidth: 1, borderTopColor: C.band },
  first: { borderTopWidth: 0, paddingTop: 0 },
  last: { paddingBottom: 0 },
  rowPhoto: { width: 46, height: 46, borderRadius: R.sm, backgroundColor: C.band },
  rowTop: { fontSize: FS.small, fontFamily: F.r, color: C.sub },
  rowTitle: { fontSize: FS.body, fontFamily: F.sb, color: C.ink },
  channel: { fontSize: FS.small, fontFamily: F.r, color: C.sub },
  rowText: { marginTop: 3, fontSize: FS.body, lineHeight: 21, fontFamily: F.r, color: C.ink },
  stars: { color: C.star },
  grid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 9 },
  empty: { paddingVertical: 40, paddingHorizontal: 20, textAlign: 'center', fontSize: FS.body, lineHeight: 24, fontFamily: F.r, color: C.sub },
});

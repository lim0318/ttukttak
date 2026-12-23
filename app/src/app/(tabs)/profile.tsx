import * as ImagePicker from 'expo-image-picker';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Icon from '../../components/Icon';
import Segmented from '../../components/Segmented';
import { CATEGORY_ICONS } from '../../components/categoryIcon';
import { recipeMenu } from '../../components/recipeMenu';
import { useRatings } from '../../components/useRatings';
import { day, starText } from '../../components/Reviews';
import { useTabSpace } from '../../components/TabBar';
import { channelLabel } from '../../shared/channel';
import TopBar from '../../components/TopBar';
import { getSettings, listStates, setSetting } from '../../db/meta';
import { listRecipes } from '../../db/recipes';
import { listAllReviews, reviewStats, type Review } from '../../db/reviews';
import { listPantry } from '../../db/shopping';
import { cardStat, type CardStat } from '../../flow/cardStat';
import { canMake } from '../../shared/pantry';
import type { Recipe } from '../../shared/recipe';
import { publishProfile, useProfile } from '../../flow/profile';
import { displayName } from '../../shared/title';
import { C, F, thumb, FS, R } from '../../theme';
import { FadeImage } from '../../components/motion';
import { keepWords } from '../../components/keepWords';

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
  const [pantry, setPantry] = useState<string[]>([]);
  const [stats, setStats] = useState<Record<string, CardStat>>({});

  const reload = useCallback(() => {
    getSettings(db).then(s => publishProfile({ name: s.name, photo: s.photo }));
    listRecipes(db).then(setRecipes);
    listAllReviews(db).then(setReviews);
    listStates(db).then(states => setFavorites(Object.keys(states).filter(id => states[id].favorite)));
    listPantry(db).then(setPantry);
    reviewStats(db).then(setStats);
  }, [db]);
  useFocusEffect(reload);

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
  const everyone = useRatings(liked.map(r => r.videoId));

  return (
    <View style={styles.screen}>
      <TopBar
        title="내 정보"
        right={
          <Pressable accessibilityRole="button" accessibilityLabel="설정" hitSlop={10} onPress={() => router.push('/settings')}>
            <Icon name="gear" size={28} color={C.ink} />
          </Pressable>
        }
      />
      <ScrollView contentContainerStyle={{ paddingTop: 8, paddingBottom: space }} keyboardShouldPersistTaps="handled">
        <View style={styles.who}>
          <Pressable accessibilityRole="button" accessibilityLabel="프로필 사진 바꾸기" onPress={pickPhoto}>
            <View style={styles.avatar}>
              {photo ? <FadeImage style={styles.avatarImage} source={{ uri: photo }} /> : <Icon name="user" size={38} weight="fill" color={C.idle} />}
            </View>
            <View style={styles.camera}>
              <Icon name="camera" size={14} weight="fill" color={C.onAcc} />
            </View>
          </Pressable>
          {([['레시피', recipes.length], ['후기', mine.length], ['관심', liked.length]] as const).map(([label, value]) => (
            <View key={label} style={styles.stat}>
              <Text style={styles.statValue}>{value}</Text>
              <Text style={styles.statLabel}>{label}</Text>
            </View>
          ))}
        </View>
        <View style={styles.nameBox}>
          {editing ? (
            <TextInput
              style={styles.input}
              value={draft}
              onChangeText={setDraft}
              placeholder="이름"
              placeholderTextColor={C.sub}
              maxLength={20}
              autoFocus
            />
          ) : (
            <Text style={[styles.nick, !name && styles.nickEmpty]} numberOfLines={1}>{name || '이름을 정해 주세요'}</Text>
          )}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={editing ? '저장' : '프로필 수정'}
            style={styles.editButton}
            onPress={() => (editing ? save() : (setDraft(name), setEditing(true)))}
          >
            <Text style={styles.edit}>{editing ? '저장' : '프로필 수정'}</Text>
          </Pressable>
        </View>
        <Segmented options={TABS} selected={tab} onSelect={setTab} />
        {tab === '내 후기' &&
          (mine.length === 0 ? (
            <View style={styles.emptyBox}>
              <Image accessibilityIgnoresInvertColors source={CATEGORY_ICONS['간식·디저트']} style={styles.emptyArt} />
              <Text style={styles.emptyTitle}>아직 후기가 없어요</Text>
              <Text style={styles.empty}>{keepWords('레시피 화면에서 별점을 눌러 후기를 남겨 보세요.')}</Text>
            </View>
          ) : (
            <View style={styles.list}>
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
            </View>
          ))}
        {tab === '관심' &&
          (liked.length === 0 ? (
            <View style={styles.emptyBox}>
              <Image accessibilityIgnoresInvertColors source={CATEGORY_ICONS['관심']} style={styles.emptyArt} />
              <Text style={styles.emptyTitle}>아직 관심 요리가 없어요</Text>
              <Text style={styles.empty}>{keepWords('레시피 화면에서 관심을 누르면 여기에 모여요.')}</Text>
            </View>
          ) : (
            <View style={styles.list}>
              {liked.map(r => {
                const stat = cardStat(stats[r.videoId], everyone[r.videoId]);
                const dish = displayName(r);
                return (
                  <Pressable
                    key={r.videoId}
                    accessibilityRole="button"
                    accessibilityLabel={dish}
                    style={styles.liked}
                    onPress={() => router.push(`/recipe/${r.videoId}`)}
                    onLongPress={() => recipeMenu(db, r, true, reload)}
                  >
                    <FadeImage style={styles.rowPhoto} source={{ uri: thumb(r.videoId) }} />
                    <View style={styles.flex}>
                      <Text style={styles.rowTitle} numberOfLines={1}>{dish}</Text>
                      <Text style={styles.channel} numberOfLines={1}>{channelLabel(r.channel)}</Text>
                      {stat ? (
                        <Text style={styles.rowTop}>
                          <Text style={styles.stars}>★ </Text>
                          {`${stat.avg.toFixed(1)} (${stat.count})`}
                        </Text>
                      ) : null}
                    </View>
                    {canMake(r, pantry) ? (
                      <View accessible accessibilityLabel="지금 만들 수 있어요" style={styles.ready}>
                        <Text style={styles.readyText}>바로 가능</Text>
                      </View>
                    ) : null}
                  </Pressable>
                );
              })}
            </View>
          ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.page },
  flex: { flex: 1 },
  who: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 20, paddingTop: 6, paddingBottom: 14 },
  nick: { fontSize: FS.large, fontFamily: F.b, color: C.ink },
  list: { marginHorizontal: 20 },
  nickEmpty: { color: C.ink },
  avatar: { width: 84, height: 84, borderRadius: 42, overflow: 'hidden', backgroundColor: C.band, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  avatarImage: { width: '100%', height: '100%' },
  camera: { position: 'absolute', right: 10, bottom: 0, width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: C.acc, borderWidth: 2, borderColor: C.bg },
  input: { fontSize: FS.large, fontFamily: F.b, color: C.ink, borderBottomWidth: 1, borderBottomColor: C.ink, paddingVertical: 4 },
  edit: { fontSize: FS.body, fontFamily: F.b, color: C.ink },
  row: { flexDirection: 'row', gap: 12, paddingVertical: 11, borderTopWidth: 1, borderTopColor: C.line },
  first: { borderTopWidth: 0, paddingTop: 0 },
  last: { paddingBottom: 0 },
  rowPhoto: { width: 72, height: 41, borderRadius: 9, backgroundColor: C.band },
  rowTop: { fontSize: FS.small, fontFamily: F.r, color: C.sub },
  rowTitle: { fontSize: FS.lead, fontFamily: F.b, color: C.ink },
  channel: { fontSize: FS.small, fontFamily: F.r, color: C.sub },
  rowText: { marginTop: 3, fontSize: FS.body, lineHeight: 21, fontFamily: F.r, color: C.ink },
  stars: { color: C.star },
  stat: { flex: 1, alignItems: 'center' },
  statValue: { fontSize: FS.title, fontFamily: F.b, color: C.ink },
  statLabel: { fontSize: FS.caption, fontFamily: F.r, color: C.sub },
  nameBox: { gap: 10, paddingHorizontal: 20, marginBottom: 14 },
  editButton: { alignItems: 'center', paddingVertical: 13, borderRadius: R.md, backgroundColor: C.soft },
  ready: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: R.sm, backgroundColor: C.band },
  readyText: { fontSize: FS.small, fontFamily: F.b, color: C.ink },
  emptyBox: { alignItems: 'center', gap: 6, paddingVertical: 30, paddingHorizontal: 20 },
  emptyArt: { width: 120, height: 120, marginBottom: 8 },
  emptyTitle: { fontSize: FS.large, fontFamily: F.b, color: C.ink },
  liked: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9 },
  empty: { textAlign: 'center', fontSize: FS.body, lineHeight: 23, fontFamily: F.r, color: C.sub },
});

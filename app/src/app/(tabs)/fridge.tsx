import { useFocusEffect, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EMPTY_ART } from '../../components/emptyArt';
import Button from '../../components/Button';
import Chip from '../../components/Chip';
import { showConfirm, showMenu, showSnack } from '../../components/dialogs';
import Icon from '../../components/Icon';
import { FadeImage, Press } from '../../components/motion';
import Sheet from '../../components/Sheet';
import { useTabSpace } from '../../components/TabBar';
import TopBar from '../../components/TopBar';
import { useShop } from '../../components/useShop';
import { listStates, type RecipeState } from '../../db/meta';
import { listRecipes } from '../../db/recipes';
import { clearPantry, listPantry, setPantry } from '../../db/shopping';
import { DICT } from '../../shared/ingredientDict';
import { igaOf } from '../../shared/josa';
import { BASICS, canMake, COMMON, findIngredients, flat, has, key, missingOf, recipeIngredients } from '../../shared/pantry';
import type { Recipe } from '../../shared/recipe';
import { displayName } from '../../shared/title';
import { C, F, FS, R, thumb } from '../../theme';

/** 한 번에 보여주는 요리와 가진 재료의 수 */
const MAX_DISHES = 5;
const MAX_OWNED = 9;

const groupTitle = (missing: number) => (missing === 0 ? '바로 만들 수 있어요' : missing === 1 ? '1개만 사면 돼요' : `${missing}개를 사면 돼요`);

export default function Fridge() {
  const db = useSQLiteContext();
  const router = useRouter();
  const space = useTabSpace();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const shop = useShop(db);
  const [pantry, setNames] = useState<string[]>([]);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [states, setStates] = useState<Record<string, RecipeState>>({});
  const [loaded, setLoaded] = useState(false);
  const [name, setName] = useState('');
  const [editing, setEditing] = useState(false);
  const [showAll, setShowAll] = useState(false);

  const reload = useCallback(() => {
    Promise.all([listPantry(db), listRecipes(db), listStates(db)]).then(([names, list, kept]) => {
      setNames(names);
      setRecipes(list);
      setStates(kept);
      setLoaded(true);
    });
  }, [db]);
  useFocusEffect(reload);

  const put = (item: string, on: boolean) => setPantry(db, item, on).then(reload);
  const add = () => {
    put(name, true);
    setName('');
  };
  const missingBasics = BASICS.filter(item => !has(pantry, item));
  const putBasics = () => missingBasics.reduce((p, item) => p.then(() => setPantry(db, item, true)), Promise.resolve()).then(reload);
  const menuItems = [
    ...(missingBasics.length > 0 ? [{ label: '기본 양념 모두 넣기', icon: 'check-square' as const, onPress: putBasics }] : []),
    ...(pantry.length > 0
      ? [{
          label: '가진 재료 모두 비우기',
          icon: 'trash' as const,
          danger: true,
          onPress: () =>
            showConfirm({
              title: '가진 재료를 모두 비울까요?',
              message: `냉장고의 재료 ${pantry.length}개를 모두 빼요.`,
              confirmLabel: '비우기',
              danger: true,
              onConfirm: () => clearPantry(db).then(reload).then(() => showSnack('재료를 모두 비웠어요')),
            }),
        }]
      : []),
  ];
  const count = recipes.filter(r => canMake(r, pantry)).length;
  // 모자란 재료가 적은 요리부터, 모자란 수가 같은 것끼리 묶는다.
  const dishes = recipes
    .flatMap(recipe => {
      const missing = missingOf(recipe, pantry);
      return missing ? [{ recipe, missing }] : [];
    })
    .sort((a, b) => a.missing.length - b.missing.length)
    .slice(0, MAX_DISHES);
  const groups = [...new Set(dishes.map(d => d.missing.length))];
  const basics = pantry.filter(p => has(BASICS, p)).length;
  const fromRecipes = recipeIngredients(recipes, pantry);
  const query = name.trim();
  const found = findIngredients(
    fromRecipes,
    [...new Set([...BASICS, ...COMMON, ...DICT.map(e => e.name)])].filter(o => !has(pantry, o)),
    query,
  );
  // 찾는 글자와 똑같은 재료가 이미 있으면 그대로 넣는 줄은 필요 없다.
  const owned = query ? pantry.find(p => key(p) === key(query)) : undefined;
  const exact = !query || !!owned || found.some(i => flat(i.name) === flat(query));

  const chips = (items: string[], have: boolean) => (
    <View style={styles.chips}>
      {items.map(item => (
        <Chip
          key={item}
          label={have ? `${item} ✕` : `＋ ${item}`}
          accessibilityLabel={`${item} ${have ? '빼기' : '넣기'}`}
          variant="tag"
          on={have}
          style={styles.chip}
          onPress={() => put(item, !have)}
        />
      ))}
    </View>
  );

  const dishRow = ({ recipe, missing }: (typeof dishes)[number]) => {
    const dish = displayName(recipe);
    return (
      <View key={recipe.videoId} style={styles.dish}>
        <Press scaleTo={0.98} accessibilityRole="button" accessibilityLabel={dish} style={styles.dishMain} onPress={() => router.push(`/recipe/${recipe.videoId}`)}>
          <FadeImage style={styles.dishPhoto} source={{ uri: thumb(recipe.videoId) }} />
          <View style={styles.flex}>
            <Text style={styles.dishName} numberOfLines={1}>{dish}</Text>
            <Text style={styles.note} numberOfLines={1}>{missing.length === 0 ? '가진 재료로 충분해요' : missing.join(', ')}</Text>
          </View>
        </Press>
        {missing.length === 0 ? (
          <Button size="sm" kind="accent" title="요리 시작" accessibilityLabel={`${dish} 요리 시작`} onPress={() => router.push(`/cook/${recipe.videoId}`)} />
        ) : (
          <Press scaleTo={0.9} accessibilityRole="button" accessibilityLabel={`${dish} 모자란 재료 담기`} hitSlop={12} onPress={() => shop(recipe, states[recipe.videoId])}>
            <Text style={styles.link}>담기</Text>
          </Press>
        )}
      </View>
    );
  };

  const ownedSection = (
    <View style={styles.box}>
      <View style={styles.sectionHead}>
        <Text style={[styles.head, styles.flex]}>{`가진 재료 ${pantry.length}`}</Text>
        <Press scaleTo={0.9} accessibilityRole="button" accessibilityLabel="편집" hitSlop={12} onPress={() => setEditing(true)}>
          <Text style={styles.link}>편집</Text>
        </Press>
      </View>
      <View style={styles.chips}>
        {(showAll ? pantry : pantry.slice(0, MAX_OWNED)).map(item => (
          <View key={item} style={styles.have}>
            <Text style={styles.haveText}>{item}</Text>
          </View>
        ))}
      </View>
      {!showAll && pantry.length > MAX_OWNED && (
        <Press scaleTo={0.98} accessibilityRole="button" accessibilityLabel={`${pantry.length - MAX_OWNED}개 더 보기`} hitSlop={8} style={styles.more} onPress={() => setShowAll(true)}>
          <Text style={styles.moreText}>{`${pantry.length - MAX_OWNED}개 더 보기`}</Text>
        </Press>
      )}
    </View>
  );

  return (
    <View style={styles.screen}>
      <TopBar
        title="냉장고"
        right={
          menuItems.length > 0 ? (
            <Press scaleTo={0.9} accessibilityRole="button" accessibilityLabel="더보기" hitSlop={10} onPress={() => showMenu({ title: '냉장고', items: menuItems })}>
              <Icon name="more" size={28} weight="bold" color={C.ink} />
            </Press>
          ) : undefined
        }
      />
      <ScrollView contentContainerStyle={{ paddingTop: 2, paddingBottom: space }} keyboardShouldPersistTaps="handled">
        <View style={styles.search}>
          <Icon name="search" size={19} color={C.ink} />
          <TextInput
            style={styles.input}
            placeholder="재료 검색"
            placeholderTextColor={C.idle}
            value={name}
            onChangeText={setName}
            onSubmitEditing={add}
            submitBehavior="submit"
          />
        </View>
        {query ? (
          <View style={styles.found}>
            {found.map(item => (
              <Press scaleTo={0.98}
                key={item.name}
                accessibilityRole="button"
                accessibilityLabel={`${item.name} 넣기`}
                style={styles.result}
                onPress={() => {
                  put(item.name, true);
                  setName('');
                }}
              >
                <View style={styles.flex}>
                  <Text style={styles.resultName}>{item.name}</Text>
                  {item.dishes.length > 0 && <Text style={styles.note}>{item.dishes.join(', ')}</Text>}
                </View>
                <Text style={styles.put}>＋ 넣기</Text>
              </Press>
            ))}
            {!exact && (
              <Press scaleTo={0.98} accessibilityRole="button" accessibilityLabel={`${query} 그대로 넣기`} style={styles.result} onPress={add}>
                <Text style={[styles.resultName, styles.flex]}>{`'${query}' 그대로 넣기`}</Text>
                <Text style={styles.put}>＋ 넣기</Text>
              </Press>
            )}
            {owned && <Text style={styles.note}>{flat(owned) === flat(query) ? '이미 냉장고에 있어요.' : `냉장고에 '${owned}'${igaOf(owned)} 이미 있어요.`}</Text>}
          </View>
        ) : !loaded ? null : pantry.length === 0 ? (
          <>
          <View style={styles.box}>
            <Image accessibilityIgnoresInvertColors source={EMPTY_ART.fridge} style={styles.emptyArt} />
            <Text style={styles.empty}>{'집에 있는 재료를 넣으면\n만들 수 있는 요리를 알려 드려요.'}</Text>
          </View>
          <View style={styles.box}>
            <Text style={[styles.head, styles.emptyHead]}>기본 양념</Text>
            {chips(BASICS, false)}
            <Button kind="sub" title="한 번에 모두 넣기" style={styles.all} onPress={putBasics} />
          </View>
          </>
        ) : (
          <>
            {recipes.length === 0 && <View style={styles.box}><Text style={styles.empty}>{'레시피를 담으면 지금 만들 수 있는\n요리를 알려 드려요.'}</Text></View>}
            {recipes.length > 0 && (
              <View style={styles.box}>
                <Press scaleTo={0.98}
                  accessibilityRole="button"
                  accessibilityLabel={`만들 수 있는 요리 ${count}개 보기`}
                  disabled={count === 0}
                  style={styles.summary}
                  onPress={() => router.navigate(`/?cookable=${Date.now()}`)}
                >
                  <View style={styles.flex}>
                    <Text style={styles.summaryLabel}>지금 만들 수 있는 요리</Text>
                    <Text style={styles.summaryCount}>{`${count}개`}</Text>
                  </View>
                  <Image accessibilityIgnoresInvertColors source={EMPTY_ART.fridgeFull} style={styles.art} />
                </Press>
                {dishes.filter(d => d.missing.length === 0).map(dishRow)}
              </View>
            )}
            {groups.filter(missing => missing > 0).map(missing => (
              <View key={missing} style={styles.box}>
                <Text style={styles.groupTitle}>{groupTitle(missing)}</Text>
                {dishes.filter(d => d.missing.length === missing).map(dishRow)}
              </View>
            ))}
            {ownedSection}
          </>
        )}
      </ScrollView>
      <Sheet visible={editing} onClose={() => setEditing(false)} bottomInset={insets.bottom} title="재료 편집" subtitle="누르면 바로 넣고 빼요" scrolls>
        <ScrollView style={{ maxHeight: height * 0.6 }}>
          <Text style={styles.editHead}>{`가진 재료 ${pantry.length}`}</Text>
          {chips(pantry, true)}
          <Text style={styles.editHead}>{`기본 양념 ${basics}/${BASICS.length}`}</Text>
          {chips(missingBasics, false)}
          <Text style={styles.editHead}>{fromRecipes.length > 0 ? '레시피에 나온 재료' : '자주 쓰는 재료'}</Text>
          {chips(fromRecipes.length > 0 ? fromRecipes.map(i => i.name).filter(n => !has(BASICS, n)) : COMMON.filter(item => !has(pantry, item)), false)}
          <Text style={[styles.note, styles.water]}>물은 따로 넣지 않아도 돼요.</Text>
        </ScrollView>
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.gray },
  flex: { flex: 1 },
  search: { height: 48, flexDirection: 'row', alignItems: 'center', gap: 9, marginHorizontal: 20, marginBottom: 12, paddingHorizontal: 15, borderRadius: R.md, backgroundColor: C.bg },
  input: { flex: 1, paddingVertical: 0, fontSize: FS.body, fontFamily: F.r, color: C.ink },
  found: { marginHorizontal: 12, marginBottom: 12, padding: 18, borderRadius: 20, backgroundColor: C.bg },
  result: { flexDirection: 'row', alignItems: 'center', paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: C.line },
  resultName: { fontSize: FS.lead, fontFamily: F.b, color: C.ink },
  put: { fontSize: FS.body, fontFamily: F.b, color: C.acc },
  note: { fontSize: FS.caption, fontFamily: F.r, color: C.sub },
  // 연회색 바탕 위에 흰 상자로 묶는다.
  box: { marginHorizontal: 12, marginBottom: 12, padding: 18, borderRadius: 20, backgroundColor: C.bg },
  summary: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  summaryLabel: { fontSize: FS.body - 1, fontFamily: F.r, color: C.sub },
  summaryCount: { fontSize: FS.head + 2, fontFamily: F.b, color: C.ink },
  art: { width: 88, height: 88 },
  emptyArt: { width: 120, height: 120, alignSelf: 'center' },
  groupTitle: { marginBottom: 4, fontSize: FS.large, fontFamily: F.b, color: C.ink },
  dish: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  dishMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  dishPhoto: { width: 72, height: 41, borderRadius: 9, backgroundColor: C.band },
  dishName: { fontSize: FS.lead - 1, fontFamily: F.b, color: C.ink },
  link: { fontSize: FS.body - 1, fontFamily: F.sb, color: C.icon },
  sectionHead: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  head: { fontSize: FS.large, fontFamily: F.b, color: C.ink },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { paddingHorizontal: 11, paddingVertical: 7 },
  have: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: R.pill, backgroundColor: C.band },
  haveText: { fontSize: FS.body - 1, fontFamily: F.r, color: C.ink },
  more: { alignSelf: 'flex-start', marginTop: 10 },
  moreText: { fontSize: FS.caption, fontFamily: F.b, color: C.ink },
  empty: { marginVertical: 12, textAlign: 'center', fontSize: FS.body, lineHeight: 23, fontFamily: F.r, color: C.sub },
  emptyHead: { marginBottom: 10 },
  all: { marginTop: 14 },
  editHead: { marginTop: 12, marginBottom: 8, fontSize: FS.caption, fontFamily: F.b, color: C.ink },
  water: { marginTop: 14 },
});

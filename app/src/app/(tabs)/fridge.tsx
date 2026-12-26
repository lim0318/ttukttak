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
import { INGREDIENT_IMAGES } from '../../components/ingredientImages';
import { FadeImage, Press } from '../../components/motion';
import Sheet from '../../components/Sheet';
import { useTabSpace } from '../../components/TabBar';
import TodaySheet from '../../components/TodaySheet';
import TopBar from '../../components/TopBar';
import { useShop } from '../../components/useShop';
import { listStates, type RecipeState } from '../../db/meta';
import { listRecipes } from '../../db/recipes';
import { clearPantry, listPantry, setPantry } from '../../db/shopping';
import { artName, seasoningLast } from '../../flow/ingredientArt';
import { DICT } from '../../shared/ingredientDict';
import { igaOf } from '../../shared/josa';
import { BASICS, canMake, COMMON, findIngredients, flat, has, key, missingOf, recipeIngredients } from '../../shared/pantry';
import type { Recipe } from '../../shared/recipe';
import { displayName } from '../../shared/title';
import { C, F, FS, R, thumb } from '../../theme';

/** "조금 부족한" 요리로 치는 모자란 재료의 수 */
const MAX_MISSING = 5;
/** 처음에 보여주는 가진 재료의 수(5칸 세 줄) */
const MAX_OWNED = 15;

const groupTitle = (missing: number) => (missing === 1 ? '1개만 사면 돼요' : `${missing}개를 사면 돼요`);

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
  const [today, setToday] = useState(false);
  const [list, setList] = useState<'ready' | 'short' | null>(null);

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
  // 모자란 재료가 적은 요리부터 늘어놓는다.
  const dishes = recipes
    .flatMap(recipe => {
      const missing = missingOf(recipe, pantry);
      return missing ? [{ recipe, missing }] : [];
    })
    .filter(d => d.missing.length <= MAX_MISSING)
    .sort((a, b) => a.missing.length - b.missing.length);
  const ready = dishes.filter(d => d.missing.length === 0);
  const short = dishes.filter(d => d.missing.length > 0);
  const groups = [...new Set(short.map(d => d.missing.length))];
  const ordered = seasoningLast(pantry);
  // 창을 먼저 닫고 움직인다. 열린 창은 새 화면과 스낵바를 가린다.
  const leave = (go: () => void) => {
    setList(null);
    go();
  };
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
          label={item}
          icon={have ? undefined : <Icon name="plus" size={13} weight="bold" color={C.ink} />}
          trail={have ? <Icon name="x" size={13} weight="bold" color={C.ink} /> : undefined}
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
        <Press scaleTo={0.98} accessibilityRole="button" accessibilityLabel={dish} style={styles.dishMain} onPress={() => leave(() => router.push(`/recipe/${recipe.videoId}`))}>
          <FadeImage style={styles.dishPhoto} source={{ uri: thumb(recipe.videoId) }} />
          <View style={styles.flex}>
            <Text style={styles.dishName} numberOfLines={1}>{dish}</Text>
            <Text style={styles.note} numberOfLines={1}>{missing.length === 0 ? '가진 재료로 충분해요' : missing.join(', ')}</Text>
          </View>
        </Press>
        {missing.length === 0 ? (
          <Button size="sm" kind="accent" title="요리 시작" accessibilityLabel={`${dish} 요리 시작`} onPress={() => leave(() => router.push(`/cook/${recipe.videoId}`))} />
        ) : (
          <Press scaleTo={0.9} accessibilityRole="button" accessibilityLabel={`${dish} 모자란 재료 담기`} hitSlop={12} onPress={() => leave(() => shop(recipe, states[recipe.videoId]))}>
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
      <View style={styles.grid}>
        {(showAll ? ordered : ordered.slice(0, MAX_OWNED)).map(item => (
          <View key={item} style={styles.have}>
            <Image testID="ingredient-art" accessibilityIgnoresInvertColors source={INGREDIENT_IMAGES[artName(item)]} style={styles.haveArt} />
            <Text style={styles.haveText} numberOfLines={1}>{item}</Text>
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
                <View style={styles.putRow}>
                  <Icon name="plus" size={14} weight="bold" color={C.acc} />
                  <Text style={styles.put}>넣기</Text>
                </View>
              </Press>
            ))}
            {!exact && (
              <Press scaleTo={0.98} accessibilityRole="button" accessibilityLabel={`${query} 그대로 넣기`} style={styles.result} onPress={add}>
                <Text style={[styles.resultName, styles.flex]}>{`'${query}' 그대로 넣기`}</Text>
                <View style={styles.putRow}>
                  <Icon name="plus" size={14} weight="bold" color={C.acc} />
                  <Text style={styles.put}>넣기</Text>
                </View>
              </Press>
            )}
            {owned && <Text style={styles.note}>{flat(owned) === flat(query) ? '이미 냉장고에 있어요.' : `냉장고에 '${owned}'${igaOf(owned)} 이미 있어요.`}</Text>}
          </View>
        ) : null}
        {!query && loaded && (
          <Press scaleTo={0.98} accessibilityRole="button" accessibilityLabel="오늘 뭐 먹지" style={[styles.box, styles.today]} onPress={() => setToday(true)}>
            <Text style={[styles.head, styles.flex]}>오늘 뭐 먹지?</Text>
            <Icon name="next" size={18} color={C.idle} />
          </Press>
        )}
        {query || !loaded ? null : pantry.length === 0 ? (
          <>
          <View style={styles.box}>
            <Image accessibilityIgnoresInvertColors source={EMPTY_ART.fridge} style={styles.emptyArt} />
            <Text style={styles.emptyTitle}>냉장고가 비어 있어요</Text>
            <Text style={styles.empty}>{'가진 재료를 넣어 보세요.'}</Text>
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
                  accessibilityLabel={`바로 만들 수 있는 요리 ${count}개 보기`}
                  disabled={count === 0}
                  style={styles.summary}
                  onPress={() => setList('ready')}
                >
                  <View style={styles.flex}>
                    <Text style={styles.summaryLabel}>바로 만들 수 있는 요리</Text>
                    <View style={styles.countRow}>
                      <Text style={styles.summaryCount}>{`${count}개`}</Text>
                      {count > 0 && <Icon name="next" size={24} weight="bold" color={C.ink} />}
                    </View>
                  </View>
                  <Image accessibilityIgnoresInvertColors source={EMPTY_ART.fridgeFull} style={styles.art} />
                </Press>
                {short.length > 0 && (
                  <Press scaleTo={0.98} accessibilityRole="button" accessibilityLabel={`재료가 조금 부족한 요리 ${short.length}개`} style={styles.shortRow} onPress={() => setList('short')}>
                    <Text style={[styles.shortText, styles.flex]}>{`재료가 조금 부족한 요리 ${short.length}개`}</Text>
                    <Icon name="next" size={18} color={C.idle} />
                  </Press>
                )}
              </View>
            )}
            {ownedSection}
          </>
        )}
      </ScrollView>
      {today && <TodaySheet onClose={() => setToday(false)} />}
      <Sheet visible={list !== null} onClose={() => setList(null)} bottomInset={insets.bottom} title={list === 'short' ? '재료가 조금 부족한 요리' : '바로 만들 수 있는 요리'} scrolls>
        <ScrollView style={{ maxHeight: height * 0.6 }}>
          {list === 'ready' && ready.map(dishRow)}
          {list === 'short' &&
            groups.map(missing => (
              <View key={missing}>
                <Text style={styles.editHead}>{groupTitle(missing)}</Text>
                {short.filter(d => d.missing.length === missing).map(dishRow)}
              </View>
            ))}
        </ScrollView>
      </Sheet>
      <Sheet visible={editing} onClose={() => setEditing(false)} bottomInset={insets.bottom} title="재료 편집" scrolls>
        <ScrollView style={{ maxHeight: height * 0.6 }}>
          <Text style={styles.editHead}>{`가진 재료 ${pantry.length}`}</Text>
          {chips(pantry, true)}
          <Text style={styles.editHead}>{`기본 양념 ${basics}/${BASICS.length}`}</Text>
          {chips(missingBasics, false)}
          <Text style={styles.editHead}>{fromRecipes.length > 0 ? '레시피에 나온 재료' : '자주 쓰는 재료'}</Text>
          {chips(fromRecipes.length > 0 ? fromRecipes.map(i => i.name).filter(n => !has(BASICS, n)) : COMMON.filter(item => !has(pantry, item)), false)}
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
  today: { flexDirection: 'row', alignItems: 'center' },
  summary: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  summaryLabel: { fontSize: FS.large, fontFamily: F.b, color: C.ink },
  summaryCount: { fontSize: FS.hero, fontFamily: F.b, color: C.ink },
  art: { width: 100, height: 100 },
  emptyArt: { width: 120, height: 120, alignSelf: 'center' },
  shortRow: { flexDirection: 'row', alignItems: 'center', marginTop: 12, paddingTop: 14, borderTopWidth: 1, borderTopColor: C.band },
  shortText: { fontSize: FS.body - 1, fontFamily: F.r, color: C.sub },
  putRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  countRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  dish: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  dishMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  dishPhoto: { width: 72, height: 41, borderRadius: 9, backgroundColor: C.band },
  dishName: { fontSize: FS.lead - 1, fontFamily: F.b, color: C.ink },
  link: { fontSize: FS.body - 1, fontFamily: F.sb, color: C.icon },
  sectionHead: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  head: { fontSize: FS.large, fontFamily: F.b, color: C.ink },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { paddingHorizontal: 11, paddingVertical: 7 },
  // 상자의 여백을 조금 파고들어 5칸이 넉넉하게 놓이게 한다.
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 14, marginHorizontal: -8 },
  have: { width: '20%', alignItems: 'center', gap: 4 },
  haveArt: { width: 48, height: 48 },
  haveText: { fontSize: FS.small, fontFamily: F.r, color: C.ink },
  more: { alignSelf: 'flex-start', marginTop: 10 },
  moreText: { fontSize: FS.caption, fontFamily: F.b, color: C.ink },
  emptyTitle: { marginTop: 8, textAlign: 'center', fontSize: FS.lead, lineHeight: 26, fontFamily: F.b, color: C.ink },
  empty: { marginVertical: 12, textAlign: 'center', fontSize: FS.body, lineHeight: 23, fontFamily: F.r, color: C.sub },
  emptyHead: { marginBottom: 10 },
  all: { marginTop: 14 },
  editHead: { marginTop: 12, marginBottom: 8, fontSize: FS.caption, fontFamily: F.b, color: C.ink },
});

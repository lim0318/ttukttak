import { useFocusEffect, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, type TextInputInstance, View } from 'react-native';
import Chip from '../../components/Chip';
import Card from '../../components/Card';
import { useTabSpace } from '../../components/TabBar';
import TopBar from '../../components/TopBar';
import { listRecipes } from '../../db/recipes';
import { clearPantry, listPantry, setPantry } from '../../db/shopping';
import { showConfirm, showMenu, showSnack } from '../../components/dialogs';
import Icon from '../../components/Icon';
import { DICT } from '../../shared/ingredientDict';
import { BASICS, canMake, COMMON, findIngredients, flat, has, key, missingOne, recipeIngredients } from '../../shared/pantry';
import { displayName } from '../../shared/title';
import type { Recipe } from '../../shared/recipe';
import { C, F, thumb, R, S, FS, field } from '../../theme';
import { Bump, FadeImage } from '../../components/motion';

export default function Fridge() {
  const db = useSQLiteContext();
  const router = useRouter();
  const space = useTabSpace();
  const [pantry, setNames] = useState<string[]>([]);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [name, setName] = useState('');
  const input = useRef<TextInputInstance>(null);

  const reload = useCallback(() => {
    listPantry(db).then(setNames);
    listRecipes(db).then(setRecipes);
  }, [db]);
  useFocusEffect(reload);

  const put = (item: string, on: boolean) => setPantry(db, item, on).then(reload);
  const add = () => {
    put(name, true);
    setName('');
  };
  const missingBasics = BASICS.filter(item => !has(pantry, item));
  const menuItems = [
    ...(missingBasics.length > 0
      ? [{ label: '기본 양념 모두 넣기', icon: 'check-square' as const, onPress: () => missingBasics.reduce((p, item) => p.then(() => setPantry(db, item, true)), Promise.resolve()).then(reload) }]
      : []),
    ...(pantry.length > 0
      ? [{
          label: '가진 재료 모두 비우기',
          icon: 'trash' as const,
          danger: true,
          onPress: () =>
            showConfirm({
              icon: 'trash',
              title: '가진 재료 모두 비우기',
              message: `냉장고의 재료 ${pantry.length}개를 모두 뺄까요?`,
              confirmLabel: '비우기',
              danger: true,
              onConfirm: () => clearPantry(db).then(reload).then(() => showSnack('재료를 모두 비웠어요')),
            }),
        }]
      : []),
  ];
  const makeable = recipes.filter(r => canMake(r, pantry));
  const count = makeable.length;
  const almost = missingOne(recipes, pantry).slice(0, 5);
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

  const chips = (items: string[], owned: boolean, chipStyle?: object) => (
    <View style={styles.chips}>
      {items.map(item => (
        <Chip
          key={item}
          label={owned ? `${item} ✕` : `＋ ${item}`}
          accessibilityLabel={`${item} ${owned ? '빼기' : '넣기'}`}
          on={owned}
          style={chipStyle}
          onPress={() => put(item, !owned)}
        />
      ))}
    </View>
  );

  return (
    <View style={styles.screen}>
      <TopBar
        title="냉장고"
        right={
          menuItems.length > 0 ? (
            <Pressable accessibilityRole="button" accessibilityLabel="더보기" hitSlop={10} onPress={() => showMenu({ title: '냉장고', items: menuItems })}>
              <Icon name="more" size={28} weight="bold" color={C.ink} />
            </Pressable>
          ) : undefined
        }
      />
      <ScrollView contentContainerStyle={{ paddingTop: 8, paddingBottom: space }} keyboardShouldPersistTaps="handled">
        <View style={styles.search}>
          <Icon name="search" size={19} color={C.ink} />
          <TextInput
            ref={input}
            style={styles.input}
            placeholder="재료 검색"
            placeholderTextColor={C.sub}
            value={name}
            onChangeText={setName}
            onSubmitEditing={add}
            submitBehavior="submit"
          />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`만들 수 있는 요리 ${count}개 보기`}
          disabled={count === 0}
          style={[styles.cta, count === 0 && styles.ctaOff]}
          onPress={() => router.navigate(`/?cookable=${Date.now()}`)}
        >
          <View style={styles.flex}>
            <Text style={styles.ctaSub}>지금 만들 수 있는 요리</Text>
            <Bump value={count} style={styles.bump}>
              <Text style={styles.ctaCount}>{`${count}개`}</Text>
            </Bump>
          </View>
          <View style={styles.stack}>
            {makeable.slice(0, 3).map((r, n) => (
              <FadeImage key={r.videoId} style={[styles.stackPhoto, n > 0 && styles.overlap]} source={{ uri: thumb(r.videoId) }} />
            ))}
          </View>
          <Icon name="next" size={20} color={C.onAcc} />
        </Pressable>
        {query ? (
          <Card>
            {found.map(item => (
              <Pressable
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
              </Pressable>
            ))}
            {!exact && (
              <Pressable accessibilityRole="button" accessibilityLabel={`${query} 그대로 넣기`} style={styles.result} onPress={add}>
                <Text style={[styles.resultName, styles.flex]}>{`'${query}' 그대로 넣기`}</Text>
                <Text style={styles.put}>＋ 넣기</Text>
              </Pressable>
            )}
            {owned && <Text style={styles.note}>{flat(owned) === flat(query) ? '이미 냉장고에 있어요.' : `냉장고에 '${owned}'이 이미 있어요.`}</Text>}
          </Card>
        ) : (
          <>
        <Card title="가지고 있는 재료" note={String(pantry.length)} style={styles.mine}>
          {pantry.length === 0 ? <Text style={styles.note}>집에 있는 재료를 눌러 주세요.</Text> : chips(pantry, true)}
          <Pressable accessibilityRole="button" accessibilityLabel="재료 추가" style={styles.addChip} onPress={() => input.current?.focus()}>
            <Text style={styles.addChipText}>＋ 추가</Text>
          </Pressable>
        </Card>
        {almost.length > 0 && (
          <Card title="하나만 더 있으면" note="만들 수 있어요" style={styles.almostCard}>
            {almost.map(({ recipe, missing }) => (
              <View key={recipe.videoId} style={styles.almost}>
                <Pressable accessibilityRole="button" accessibilityLabel={displayName(recipe)} style={styles.almostMain} onPress={() => router.push(`/recipe/${recipe.videoId}`)}>
                  <FadeImage style={styles.almostPhoto} source={{ uri: thumb(recipe.videoId) }} />
                  <View style={styles.flex}>
                    <Text style={styles.resultName} numberOfLines={1}>{displayName(recipe)}</Text>
                    <Text style={styles.note} numberOfLines={1}>{`${missing}만 있으면 돼요`}</Text>
                  </View>
                </Pressable>
                <Chip
                  variant="line"
                  style={styles.almostBtn}
                  label={`＋ ${missing}`}
                  accessibilityLabel={`${displayName(recipe)}에 필요한 ${missing} 넣기`}
                  onPress={() => put(missing, true)}
                />
              </View>
            ))}
          </Card>
        )}
        <Card title="기본 양념" note={`${basics}/${BASICS.length}`} style={styles.spice}>
          {chips(BASICS.filter(item => !has(pantry, item)), false, styles.spiceChip)}
        </Card>
        <Card title={fromRecipes.length > 0 ? '레시피에 나온 재료' : '자주 쓰는 재료'} style={styles.pool}>
          {chips(
            fromRecipes.length > 0 ? fromRecipes.map(i => i.name).filter(n => !has(BASICS, n)) : COMMON.filter(item => !has(pantry, item)),
            false,
            styles.poolChip,
          )}
        </Card>
        <Text style={[styles.note, styles.pad]}>물은 따로 넣지 않아도 돼요.</Text>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.page },
  cta: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: S.page, marginBottom: 10, paddingVertical: 14, paddingHorizontal: 16, borderRadius: R.lg, backgroundColor: C.acc },
  ctaOff: { opacity: 0.4 },
  ctaSub: { fontSize: FS.small, fontFamily: F.r, color: 'rgba(255,255,255,0.7)' },
  ctaCount: { fontSize: FS.title, fontFamily: F.b, color: C.onAcc },
  stack: { flexDirection: 'row' },
  stackPhoto: { width: 36, height: 36, borderRadius: 18, borderWidth: 2, borderColor: C.acc, backgroundColor: C.band },
  overlap: { marginLeft: -10 },
  addChip: { alignSelf: 'flex-start', marginTop: 8, paddingHorizontal: 13, paddingVertical: 8, borderRadius: R.pill, borderWidth: 1, borderStyle: 'dashed', borderColor: C.sub },
  addChipText: { fontSize: FS.body, fontFamily: F.r, color: C.ink },
  // 세 박스가 한눈에 구분되게: 내 재료는 검정 테두리, 양념은 연한 주황, 레시피에서 나온 재료는 연회색.
  mine: { borderWidth: 2, borderColor: C.ink, elevation: 0, shadowOpacity: 0 },
  spice: { backgroundColor: C.warm, elevation: 0, shadowOpacity: 0 },
  spiceChip: { backgroundColor: C.bg, borderWidth: 1, borderColor: C.warmLine },
  pool: { backgroundColor: C.soft, elevation: 0, shadowOpacity: 0 },
  poolChip: { backgroundColor: C.bg },
  almostCard: { borderWidth: 2, borderColor: C.ink, borderStyle: 'dashed', elevation: 0, shadowOpacity: 0 },
  almostBtn: { borderWidth: 2, borderColor: C.ink, backgroundColor: C.bg },
  almost: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 7 },
  almostMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  almostPhoto: { width: 36, height: 36, borderRadius: R.sm, backgroundColor: C.band },
  pad: { paddingHorizontal: 16 },
  bump: { alignSelf: 'flex-start' },
  search: { height: 44, flexDirection: 'row', alignItems: 'center', gap: 9, marginHorizontal: S.page, marginBottom: 10, paddingHorizontal: 13, ...field },
  input: { flex: 1, paddingVertical: 0, fontSize: FS.body, fontFamily: F.r, color: C.ink },
  head: { marginTop: 10, fontSize: FS.lead, fontFamily: F.b, color: C.ink },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  flex: { flex: 1 },
  result: { flexDirection: 'row', alignItems: 'center', paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: C.line },
  resultName: { fontSize: FS.lead, fontFamily: F.b, color: C.ink },
  put: { fontSize: FS.body, fontFamily: F.b, color: C.acc },
  note: { fontSize: FS.caption, fontFamily: F.r, color: C.sub },
});

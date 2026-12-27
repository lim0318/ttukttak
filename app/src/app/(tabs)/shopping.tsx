import { useFocusEffect, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image, Linking, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { keepWords } from '../../components/keepWords';
import { EMPTY_ART } from '../../components/emptyArt';
import Button from '../../components/Button';
import { showConfirm, showMenu, showSnack } from '../../components/dialogs';
import Icon from '../../components/Icon';
import { listRecipes } from '../../db/recipes';
import { useTabSpace } from '../../components/TabBar';
import { TAB_HEIGHT } from '../../flow/bottomSpace';
import { useKeyboardShown } from '../../components/useKeyboardShown';
import { setFooter } from '../../flow/footer';
import { channelLabel } from '../../shared/channel';
import TopBar from '../../components/TopBar';
import Segmented from '../../components/Segmented';
import { FadeImage, Pop, ProgressBar, Press } from '../../components/motion';
import {
  addManual,
  clearAll,
  clearChecked,
  listByDish,
  listPantry,
  listShopping,
  removeDish,
  removeLines,
  restoreLines,
  setChecked,
  setPantry,
  type DishGroup,
  type ShoppingLine,
} from '../../db/shopping';
import { coupangSearchUrl } from '../../shared/coupang';
import { eul, eulOf } from '../../shared/josa';
import { has } from '../../shared/pantry';
import { C, F, thumb, FS, R, S } from '../../theme';
import { tick } from '../../flow/haptic';

/** 고정 버튼(48)과 위아래 틈만큼 목록 아래를 더 비운다 */
const FOOTER_SPACE = 66;
/** 차례로 담기 상자가 떠 있을 때 비우는 높이 */
const RUN_SPACE = 190;

export default function Shopping() {
  const db = useSQLiteContext();
  const router = useRouter();
  const space = useTabSpace();
  const { bottom } = useSafeAreaInsets();
  const typing = useKeyboardShown();
  const [lines, setLines] = useState<ShoppingLine[]>([]);
  const [groups, setGroups] = useState<DishGroup[]>([]);
  const [view, setView] = useState('요리별');
  const [name, setName] = useState('');
  const [channels, setChannels] = useState<Record<string, string>>({});
  // 쿠팡에서 차례로 담기: 찾을 이름들과 지금 연 자리. 담았다고 누른 것은 '담음'만 붙이고 체크(샀어요)는 하지 않는다.
  const [run, setRun] = useState<{ names: string[]; at: number }>();
  const [carted, setCarted] = useState<string[]>([]);

  const reload = useCallback(() => {
    listShopping(db).then(setLines);
    listByDish(db).then(setGroups);
    listRecipes(db).then(rs => setChannels(Object.fromEntries(rs.map(r => [r.videoId, r.channel]))));
  }, [db]);
  useFocusEffect(reload);

  const add = async () => {
    await addManual(db, name);
    setName('');
    reload();
  };

  const removeGroup = (group: DishGroup) =>
    showConfirm({
      title: `"${group.dish}"${eulOf(group.dish)} 뺄까요?`,
      message: `이 묶음의 재료 ${group.lines.length}개를 장보기에서 빼요.`,
      confirmLabel: '빼기',
      danger: true,
      onConfirm: () => removeDish(db, group.videoId).then(reload),
    });

  const removeAll = () =>
    showConfirm({
      title: '장보기를 모두 삭제할까요?',
      message: `담은 재료 ${lines.length}개가 삭제돼요.`,
      confirmLabel: '삭제',
      danger: true,
      onConfirm: () => clearAll(db).then(reload),
    });

  // 재료 하나만 손보기. 뺀 것은 스낵바에서 되돌릴 수 있다.
  const take = async (line: ShoppingLine, text: string, undo?: () => Promise<void>) => {
    const rows = await removeLines(db, line.ids);
    reload();
    showSnack(text, {
      label: '되돌리기',
      onPress: async () => {
        await undo?.();
        await restoreLines(db, rows);
        reload();
      },
    });
  };
  const haveIt = async (line: ShoppingLine) => {
    // 이미 있던 것(비슷한 이름 포함)은 냉장고를 건드리지 않는다.
    if (has(await listPantry(db), line.name)) return take(line, `${eul(line.name)} 목록에서 뺐어요`);
    await setPantry(db, line.name, true);
    return take(line, `${eul(line.name)} 냉장고에 넣었어요`, () => setPantry(db, line.name, false));
  };
  const lineMenu = (line: ShoppingLine) =>
    showMenu({
      title: line.name,
      subtitle: [line.dishes.join(', '), line.amount].filter(Boolean).join(' · ') || undefined,
      items: [
        { label: '냉장고에 있어요', icon: 'fridge', onPress: () => haveIt(line) },
        { label: '쿠팡에서 찾기', icon: 'external', onPress: () => Linking.openURL(coupangSearchUrl(line.name)) },
        { label: '이 재료 빼기', icon: 'trash', danger: true, onPress: () => take(line, `${eul(line.name)} 뺐어요`) },
      ],
    });

  const toFind = [...new Set(lines.filter(l => !l.checked && !carted.includes(l.name)).map(l => l.name))];
  const search = (names: string[], at: number) => {
    setRun({ names, at });
    Linking.openURL(coupangSearchUrl(names[at]));
  };
  const nextFind = (added: boolean) => {
    if (!run) return;
    if (added) setCarted(c => [...c, run.names[run.at]]);
    if (run.at + 1 < run.names.length) search(run.names, run.at + 1);
    else setRun(undefined);
  };
  // 도는 중에 목록을 비우면 남은 것도 버린다.
  const running = lines.length > 0 ? run : undefined;

  const row = (line: ShoppingLine, showDishes: boolean) => (
    <View key={`${line.name}-${line.checked}`} style={styles.row}>
      <Press
        accessibilityRole="checkbox"
        accessibilityState={{ checked: line.checked }}
        accessibilityLabel={line.name}
        accessibilityHint="길게 누르면 빼거나 냉장고로 옮겨요"
        style={styles.main}
        onPress={() => {
          tick();
          setChecked(db, line.ids, !line.checked).then(reload);
        }}
        onLongPress={() => lineMenu(line)}
      >
        <Pop on={line.checked}>
          <View style={[styles.box, line.checked && styles.boxOn]}>{line.checked ? <Icon name="check" size={16} weight="bold" color={C.onAcc} /> : null}</View>
        </Pop>
        <View style={styles.flex}>
          <Text style={[styles.name, line.checked && styles.done]}>{line.name}</Text>
          {showDishes && line.dishes.length > 0 && <Text style={styles.dishes}>{line.dishes.join(', ')}</Text>}
        </View>
        {!line.checked && carted.includes(line.name) && <Text style={styles.carted}>담음</Text>}
        <Text style={[styles.amount, line.checked && styles.done]}>{line.amount}</Text>
      </Press>
      <Press scaleTo={0.9}
        accessibilityRole="link"
        accessibilityLabel={`${line.name} 쿠팡에서 보기`}
        hitSlop={8}
        style={styles.shop}
        onPress={() => Linking.openURL(coupangSearchUrl(line.name))}
      >
        <Text style={styles.shopText}>쿠팡</Text>
        <Icon name="external" size={13} color={C.sub} />
      </Press>
    </View>
  );

  const total = lines.length;
  const bought = lines.filter(l => l.checked).length;
  // 산 재료를 냉장고로 옮기고 장보기에서는 지운다. 냉장고에 이미 있는 재료(비슷한 이름 포함)는 다시 넣지 않는다.
  const moveBought = async () => {
    const names = [...new Set(lines.filter(l => l.checked).map(l => l.name))];
    const owned = await listPantry(db);
    const fresh = names.filter(n => !has(owned, n));
    for (const n of fresh) await setPantry(db, n, true);
    await clearChecked(db);
    reload();
    showSnack(
      fresh.length === 0
        ? '이미 냉장고에 있어 목록에서 뺐어요'
        : `재료 ${fresh.length}개를 냉장고에 넣었어요`,
    );
  };
  // 산 것이 있으면 냉장고로 옮기는 버튼을 막대 위에 고정한다. 글자를 치는 동안에는 숨긴다.
  const footer = (bought > 0 || !!running) && !typing;
  const footerHeight = footer ? (running ? RUN_SPACE : 0) + (bought > 0 ? FOOTER_SPACE : 0) : 0;
  useFocusEffect(
    useCallback(() => {
      setFooter(footerHeight);
      return () => setFooter(0);
    }, [footerHeight]),
  );
  const more = () =>
    showMenu({
      title: '장보기',
      items: [
        ...(bought > 0
          ? [
              { label: '산 것 냉장고에 넣기', icon: 'fridge' as const, onPress: moveBought },
              { label: '산 것 삭제하기', icon: 'check-square' as const, onPress: () => clearChecked(db).then(reload) },
            ]
          : []),
        { label: '전체 삭제', icon: 'trash' as const, danger: true, onPress: removeAll },
      ],
    });

  return (
    <View style={styles.screen}>
      <TopBar
        title="장보기"
        sub={total > 0 ? `${total}개 중 ${bought}개 샀어요` : '담은 재료 없음'}
        right={
          total > 0 ? (
            <Press scaleTo={0.9} accessibilityRole="button" accessibilityLabel="더보기" hitSlop={10} onPress={more}>
              <Icon name="more" size={28} weight="bold" color={C.ink} />
            </Press>
          ) : undefined
        }
      />
      {total > 0 && <ProgressBar ratio={bought / total} color={C.ink} track={C.line} style={styles.progress} />}
      <ScrollView contentContainerStyle={{ paddingTop: 8, paddingBottom: space + footerHeight }} keyboardShouldPersistTaps="handled">
        <View style={styles.addRow}>
          <TextInput
            style={styles.input}
            placeholder="＋ 직접 추가"
            placeholderTextColor={C.idle}
            value={name}
            onChangeText={setName}
            onSubmitEditing={add}
          />
          {name.trim() ? (
            <Press accessibilityRole="button" accessibilityLabel="추가" hitSlop={8} style={styles.addButton} onPress={add}>
              <Text style={styles.addText}>추가</Text>
            </Press>
          ) : null}
        </View>
        {total > 0 && <Segmented options={['요리별', '합쳐 보기']} selected={view} onSelect={setView} />}
        {total === 0 && (
          <View style={styles.emptyBox}>
            <Image accessibilityIgnoresInvertColors source={EMPTY_ART.basket} style={styles.emptyArt} />
            <Text style={styles.emptyTitle}>살 것이 없어요</Text>
            <Text style={styles.empty}>{keepWords('레시피에서 담으면 여기에 모여요.')}</Text>
          </View>
        )}
        {view === '합쳐 보기' ? (
          total > 0 && <View style={styles.group}>{lines.map(line => row(line, true))}</View>
        ) : (
          groups.map(group => {
            const done = group.lines.filter(l => l.checked).length;
            const channel = group.videoId ? channels[group.videoId] : '';
            return (
              <View key={group.videoId ?? 'manual'} style={styles.group}>
                <View style={styles.groupHead}>
                  {group.videoId ? <FadeImage style={styles.groupPhoto} source={{ uri: thumb(group.videoId) }} /> : null}
                  <Press scaleTo={0.98} style={styles.flex} disabled={!group.videoId} onPress={() => router.push(`/recipe/${group.videoId}`)}>
                    <Text style={styles.groupName} numberOfLines={1}>{group.dish}</Text>
                    {group.videoId ? <Text style={styles.channel} numberOfLines={1}>{channelLabel(channel)}</Text> : null}
                  </Press>
                  <Text style={styles.count}>{`${done}/${group.lines.length}`}</Text>
                  <Press scaleTo={0.9} accessibilityRole="button" accessibilityLabel={`${group.dish} 빼기`} hitSlop={10} onPress={() => removeGroup(group)}>
                    <Icon name="x" size={18} color={C.sub} />
                  </Press>
                </View>
                {group.lines.map(line => row(line, false))}
              </View>
            );
          })
        )}
        {!running && toFind.length > 0 && (
          <Button kind="sub" title={`쿠팡에서 재료 ${toFind.length}개 차례로 담기`} style={styles.runStart} onPress={() => search(toFind, 0)} />
        )}
      </ScrollView>
      {footer && (
        <View style={[styles.footer, { bottom: bottom + TAB_HEIGHT + 10 }]}>
          {running && (
            <View style={styles.run}>
              <Text style={styles.runTitle}>{`${running.names[running.at]} 담았어요? (${running.at + 1}/${running.names.length})`}</Text>
              <Button kind="accent" title={running.names[running.at + 1] ? `담았어요 · 다음: ${running.names[running.at + 1]}` : '담았어요 · 끝내기'} oneLine onPress={() => nextFind(true)} />
              <View style={styles.runRow}>
                <Button kind="sub" title={running.names[running.at + 1] ? '안 담고 다음' : '안 담고 끝내기'} style={styles.flex} onPress={() => nextFind(false)} />
                <Button kind="sub" title="그만하기" style={styles.flex} onPress={() => setRun(undefined)} />
              </View>
            </View>
          )}
          {/* 마트에서 산 것도 넣을 수 있게, 쿠팡을 도는 중에도 그대로 둔다. */}
          {bought > 0 && <Button kind={running ? 'sub' : 'accent'} size="xl" title={`산 것 ${bought}개 냉장고에 넣기`} onPress={moveBought} />}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  emptyBox: { alignItems: 'center', gap: 6, marginHorizontal: 12, paddingVertical: 32, paddingHorizontal: 20, borderRadius: R.xl, backgroundColor: C.group },
  empty: { fontSize: FS.lead, lineHeight: 26, fontFamily: F.r, color: C.sub },
  progress: { marginHorizontal: 20, marginBottom: 14 },
  addRow: { flexDirection: 'row', alignItems: 'center', minHeight: 52, marginHorizontal: 20, marginBottom: 12, paddingRight: 8, borderRadius: R.md, backgroundColor: C.group },
  addButton: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: R.pill, backgroundColor: C.ink },
  addText: { fontSize: FS.caption, fontFamily: F.b, color: C.onAcc },
  input: { flex: 1, paddingHorizontal: 15, paddingVertical: 12, fontSize: FS.body, fontFamily: F.r, color: C.ink },
  // 요리 묶음마다 흰 상자 하나.
  emptyArt: { width: 120, height: 120, marginBottom: 4 },
  emptyTitle: { width: '100%', textAlign: 'center', fontSize: FS.large, fontFamily: F.b, color: C.ink },
  group: { marginHorizontal: 12, marginBottom: 12, padding: 18, borderRadius: R.xl, backgroundColor: C.group, paddingVertical: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 11 },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  flex: { flex: 1 },
  name: { fontSize: FS.lead, fontFamily: F.r, color: C.ink },
  amount: { fontSize: FS.body, fontFamily: F.r, color: C.sub },
  done: { textDecorationLine: 'line-through', opacity: 0.4 },
  dishes: { fontSize: FS.small, fontFamily: F.r, color: C.sub },
  shop: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingHorizontal: 8, paddingVertical: 5, borderRadius: R.pill, backgroundColor: C.bg },
  shopText: { fontSize: FS.small, fontFamily: F.r, color: C.sub },
  box: { width: 24, height: 24, borderRadius: R.sm, borderWidth: 2, borderColor: C.grip, alignItems: 'center', justifyContent: 'center' },
  boxOn: { borderColor: C.ink, backgroundColor: C.ink },
  footer: { position: 'absolute', left: S.page, right: S.page, gap: 8 },
  carted: { fontSize: FS.small, fontFamily: F.b, color: C.verified },
  runStart: { marginHorizontal: 12, marginBottom: 12 },
  run: { gap: 8, padding: 14, borderRadius: R.lg, borderWidth: 1, borderColor: C.line, backgroundColor: C.bg, elevation: 6 },
  runTitle: { fontSize: FS.lead, fontFamily: F.b, color: C.ink },
  runRow: { flexDirection: 'row', gap: 8 },
  groupHead: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingBottom: 8 },
  groupPhoto: { width: 64, height: 36, borderRadius: R.sm, backgroundColor: C.band },
  groupName: { fontSize: FS.lead, fontFamily: F.b, color: C.ink },
  channel: { fontSize: FS.small, fontFamily: F.r, color: C.sub },
  count: { fontSize: FS.caption, fontFamily: F.r, color: C.sub },
});

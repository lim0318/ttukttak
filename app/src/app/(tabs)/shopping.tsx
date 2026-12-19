import { useFocusEffect, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Button from '../../components/Button';
import Card from '../../components/Card';
import { showConfirm, showMenu } from '../../components/dialogs';
import Icon from '../../components/Icon';
import { listRecipes } from '../../db/recipes';
import { useTabSpace } from '../../components/TabBar';
import { channelLabel } from '../../shared/channel';
import TopBar from '../../components/TopBar';
import Segmented from '../../components/Segmented';
import { FadeImage, Pop, ProgressBar } from '../../components/motion';
import {
  addManual,
  clearAll,
  clearChecked,
  listByDish,
  listShopping,
  removeDish,
  setChecked,
  setPantry,
  type DishGroup,
  type ShoppingLine,
} from '../../db/shopping';
import { coupangSearchUrl } from '../../shared/coupang';
import { C, F, thumb, FS, R, S, field } from '../../theme';

export default function Shopping() {
  const db = useSQLiteContext();
  const router = useRouter();
  const space = useTabSpace();
  const [lines, setLines] = useState<ShoppingLine[]>([]);
  const [groups, setGroups] = useState<DishGroup[]>([]);
  const [view, setView] = useState('요리별');
  const [name, setName] = useState('');
  const [channels, setChannels] = useState<Record<string, string>>({});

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

  const pantry = (line: ShoppingLine) =>
    showMenu({
      title: line.name,
      subtitle: '냉장고에 넣어 두면 레시피에서 담을 때 빠져요.',
      items: [
        { label: '늘 사야 해요', onPress: () => setPantry(db, line.name, false).then(() => setChecked(db, line.ids, false)).then(reload) },
        { label: '집에 있어요', onPress: () => setPantry(db, line.name, true).then(() => setChecked(db, line.ids, true)).then(reload) },
      ],
    });

  const removeGroup = (group: DishGroup) =>
    showConfirm({
      icon: 'trash',
      title: group.dish,
      message: '이 묶음을 장보기에서 뺄까요?',
      confirmLabel: '빼기',
      danger: true,
      onConfirm: () => removeDish(db, group.videoId).then(reload),
    });

  const removeAll = () =>
    showConfirm({
      icon: 'trash',
      title: '전체 삭제',
      message: '장보기 목록을 모두 지울까요?',
      confirmLabel: '삭제',
      danger: true,
      onConfirm: () => clearAll(db).then(reload),
    });

  const row = (line: ShoppingLine, showDishes: boolean) => (
    <View key={`${line.name}-${line.checked}`} style={styles.row}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: line.checked }}
        accessibilityLabel={line.name}
        style={styles.main}
        onPress={() => setChecked(db, line.ids, !line.checked).then(reload)}
        onLongPress={() => pantry(line)}
      >
        <Pop on={line.checked}>
          <Icon name={line.checked ? 'check-circle' : 'circle'} size={24} weight={line.checked ? 'fill' : 'regular'} color={line.checked ? C.acc : C.sub} />
        </Pop>
        <View style={styles.flex}>
          <Text style={[styles.name, line.checked && styles.done]}>{line.name}</Text>
          {showDishes && line.dishes.length > 0 && <Text style={styles.dishes}>{line.dishes.join(', ')}</Text>}
        </View>
        <Text style={[styles.amount, line.checked && styles.done]}>{line.amount}</Text>
      </Pressable>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={`${line.name} 쿠팡에서 보기`}
        hitSlop={8}
        style={styles.shop}
        onPress={() => Linking.openURL(coupangSearchUrl(line.name))}
      >
        <Icon name="cart" size={20} color={C.sub} />
      </Pressable>
    </View>
  );

  const total = lines.length;
  const bought = lines.filter(l => l.checked).length;
  const more = () =>
    showMenu({
      title: '장보기',
      items: [
        ...(bought > 0 ? [{ label: '산 것 삭제', icon: 'check-square' as const, onPress: () => clearChecked(db).then(reload) }] : []),
        { label: '전체 삭제', icon: 'trash' as const, danger: true, onPress: removeAll },
      ],
    });

  return (
    <View style={styles.screen}>
      <TopBar
        title="장보기"
        sub={total > 0 ? `${total}개 중 ${bought}개 샀어요` : undefined}
        right={
          total > 0 ? (
            <Pressable accessibilityRole="button" accessibilityLabel="더보기" hitSlop={10} onPress={more}>
              <Icon name="more" size={28} weight="bold" color={C.ink} />
            </Pressable>
          ) : undefined
        }
      />
      {total > 0 && <ProgressBar ratio={bought / total} color={C.accent} track={C.line} style={styles.progress} />}
      <ScrollView contentContainerStyle={{ paddingTop: 8, paddingBottom: space }} keyboardShouldPersistTaps="handled">
        <View style={styles.addRow}>
          <TextInput
            style={styles.input}
            placeholder="＋ 직접 추가"
            placeholderTextColor={C.sub}
            value={name}
            onChangeText={setName}
            onSubmitEditing={add}
          />
          <Button title="추가" onPress={add} />
        </View>
        {total > 0 && <Segmented options={['요리별', '합쳐 보기']} selected={view} onSelect={setView} />}
        {total === 0 && (
          <View style={styles.emptyBox}>
            <Text style={styles.empty}>레시피에서</Text>
            <View style={styles.emptyIcon}>
              <Icon name="bag" size={20} color={C.ink} />
            </View>
            <Text style={styles.empty}>를 누르면 여기에 모여요.</Text>
          </View>
        )}
        {view === '합쳐 보기' ? (
          total > 0 && <Card>{lines.map(line => row(line, true))}</Card>
        ) : (
          groups.map((group, gi) => {
            const done = group.lines.filter(l => l.checked).length;
            const channel = group.videoId ? channels[group.videoId] : '';
            return (
              <View key={group.videoId ?? 'manual'}>
                {gi > 0 && <View style={styles.divider} />}
                <View style={styles.group}>
                <View style={styles.groupHead}>
                  {group.videoId ? <FadeImage style={styles.groupPhoto} source={{ uri: thumb(group.videoId) }} /> : null}
                  <Pressable style={styles.flex} disabled={!group.videoId} onPress={() => router.push(`/recipe/${group.videoId}`)}>
                    <Text style={styles.groupName} numberOfLines={1}>{group.dish}</Text>
                    {group.videoId ? <Text style={styles.channel} numberOfLines={1}>{channelLabel(channel)}</Text> : null}
                  </Pressable>
                  <Text style={styles.count}>{`${done}/${group.lines.length}`}</Text>
                  <Pressable accessibilityRole="button" accessibilityLabel={`${group.dish} 빼기`} hitSlop={10} onPress={() => removeGroup(group)}>
                    <Icon name="x" size={18} color={C.sub} />
                  </Pressable>
                </View>
                {group.lines.map(line => row(line, false))}
                </View>
              </View>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.page },
  emptyBox: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 32, paddingHorizontal: 20 },
  empty: { fontSize: FS.lead, lineHeight: 26, fontFamily: F.r, color: C.sub },
  emptyIcon: { width: 32, height: 32, borderRadius: R.sm, backgroundColor: C.bg, borderWidth: 2, borderColor: C.line, alignItems: 'center', justifyContent: 'center' },
  progress: { marginHorizontal: S.page, marginBottom: 12 },
  addRow: { flexDirection: 'row', alignItems: 'stretch', gap: 8, marginHorizontal: S.page, marginBottom: 10 },
  input: { flex: 1, paddingHorizontal: 14, paddingVertical: 12, ...field, fontSize: FS.body, fontFamily: F.r, color: C.ink },
  // 요리 묶음은 박스 없이 굵은 띠로만 나눈다.
  group: { marginHorizontal: S.page },
  divider: { height: 8, backgroundColor: C.band, marginTop: 6, marginBottom: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, borderTopWidth: 1, borderTopColor: C.band },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  flex: { flex: 1 },
  name: { fontSize: FS.lead, fontFamily: F.b, color: C.ink },
  amount: { fontSize: FS.body, fontFamily: F.r, color: C.sub },
  done: { textDecorationLine: 'line-through', opacity: 0.4 },
  dishes: { fontSize: FS.small, fontFamily: F.r, color: C.sub },
  shop: { paddingLeft: 4 },
  groupHead: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingBottom: 8 },
  groupPhoto: { width: 34, height: 34, borderRadius: R.sm, backgroundColor: C.band },
  groupName: { fontSize: FS.lead, fontFamily: F.b, color: C.ink },
  channel: { fontSize: FS.small, fontFamily: F.r, color: C.sub },
  count: { fontSize: FS.caption, fontFamily: F.r, color: C.sub },
});

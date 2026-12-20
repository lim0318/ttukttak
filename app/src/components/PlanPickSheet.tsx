import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { homeList } from '../flow/homeList';
import { canMake } from '../shared/pantry';
import type { Recipe } from '../shared/recipe';
import { displayName } from '../shared/title';
import { fromDay, WEEKDAYS } from '../shared/week';
import { C, F, FS, field, thumb } from '../theme';
import Icon from './Icon';
import { FadeImage } from './motion';
import Sheet, { SheetRow } from './Sheet';

type Props = {
  visible: boolean;
  bottomInset: number;
  /** 요리를 넣을 날(YYYY-MM-DD). 없으면 창이 닫힌다. */
  day: string | null;
  recipes: Recipe[];
  pantry: string[];
  onPick: (recipe: Recipe) => void;
  onClose: () => void;
};

// 메뉴 탭의 요일 칸에서 "요리 추가"를 누르면 올라오는 창. 내 레시피 중에서 고른다.
export default function PlanPickSheet({ visible, bottomInset, day, recipes, pantry, onPick, onClose }: Props) {
  const [query, setQuery] = useState('');
  // 닫히는 동안 day 가 비어도 제목이 바뀌지 않게 마지막 날짜를 기억한다.
  const last = useRef(day);
  if (day) last.current = day;
  const shownDay = day ?? last.current;
  const date = shownDay ? fromDay(shownDay) : null;
  const title = date ? `${WEEKDAYS[date.getDay()]}요일 ${date.getMonth() + 1}/${date.getDate()} 요리 추가` : '요리 추가';
  const found = homeList(recipes, query, '전체');
  const ready = found.filter(r => canMake(r, pantry));

  const row = (r: Recipe) => (
    <SheetRow
      key={r.videoId}
      label={displayName(r)}
      note={r.channel}
      icon={<FadeImage style={styles.photo} source={{ uri: thumb(r.videoId) }} />}
      onPress={() => {
        setQuery('');
        onPick(r);
      }}
    />
  );

  return (
    <Sheet
      visible={visible}
      onClose={() => {
        setQuery('');
        onClose();
      }}
      bottomInset={bottomInset}
      title={title}
      subtitle="내 레시피에서 골라요"
    >
      {recipes.length === 0 ? (
        <Text style={styles.empty}>아직 레시피가 없어요</Text>
      ) : (
        <>
          <View style={styles.search}>
            <Icon name="search" size={19} color={C.ink} />
            <TextInput style={styles.input} placeholder="요리 이름이나 재료" placeholderTextColor={C.sub} value={query} onChangeText={setQuery} />
          </View>
          <ScrollView style={styles.list} keyboardShouldPersistTaps="handled">
            {ready.length > 0 && (
              <>
                <Text style={styles.label}>지금 냉장고 재료로 만들 수 있어요</Text>
                {ready.map(row)}
              </>
            )}
            <Text style={styles.label}>전체</Text>
            {found.length === 0 ? <Text style={styles.empty}>찾는 레시피가 없어요</Text> : found.map(row)}
          </ScrollView>
        </>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  search: { height: 44, flexDirection: 'row', alignItems: 'center', gap: 9, marginTop: 6, paddingHorizontal: 13, ...field },
  input: { flex: 1, paddingVertical: 0, fontSize: FS.body, fontFamily: F.r, color: C.ink },
  list: { maxHeight: 360 },
  label: { marginTop: 14, marginBottom: 2, fontSize: FS.caption, fontFamily: F.b, color: C.sub },
  photo: { width: 44, height: 44, borderRadius: 10, backgroundColor: C.band },
  empty: { paddingVertical: 28, textAlign: 'center', fontSize: FS.body, fontFamily: F.r, color: C.sub },
});

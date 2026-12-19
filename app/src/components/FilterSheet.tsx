import { Modal, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import Button from './Button';
import Chip from './Chip';
import { HOT_RATINGS, HOT_SORTS, RATINGS, SORTS, type Filters, type HotFilters } from '../flow/filters';
import { C, F, FS } from '../theme';

type Props = {
  visible: boolean;
  /** 휴대폰 아래 막대 높이. 맨 아래 버튼이 가려지지 않게 그만큼 띄운다. */
  bottomInset: number;
  onClose: () => void;
  filters: Filters;
  cuisine: string;
  /** 저장해 둔 나라. '전체' 는 안에 없다. */
  cuisines: string[];
  onFilters: (patch: Partial<Filters>) => void;
  onCuisine: (cuisine: string) => void;
  onReset: () => void;
  /** 지금 고른 조건으로 보이는 레시피 수 */
  count: number;
  /** 인기 요리 모드. 정렬, 별점, 스위치가 인기 요리용으로 바뀐다. */
  hot?: { filters: HotFilters; onFilters: (patch: Partial<HotFilters>) => void };
};

function Options<T extends string | number>({ items, selected, label, onSelect }: {
  items: readonly T[];
  selected: T;
  label: (item: T) => string;
  onSelect: (item: T) => void;
}) {
  return (
    <View style={styles.options}>
      {items.map(item => (
        <Chip key={String(item)} label={label(item)} on={item === selected} onPress={() => onSelect(item)} />
      ))}
    </View>
  );
}

// 아래에서 올라오는 필터 창. 고르는 즉시 목록에 반영되고, 아래 버튼은 닫기만 한다.
export default function FilterSheet({ visible, bottomInset, onClose, filters, cuisine, cuisines, onFilters, onCuisine, onReset, count, hot }: Props) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable accessibilityLabel="필터 닫기" style={styles.backdrop} onPress={onClose} />
      <View style={[styles.sheet, { paddingBottom: bottomInset + 24 }]}>
        <View style={styles.grip} />
        <View style={styles.head}>
          <Text style={styles.title}>필터</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="필터 초기화" hitSlop={10} onPress={onReset}>
            <Text style={styles.reset}>초기화</Text>
          </Pressable>
        </View>

        <Text style={styles.section}>정렬</Text>
        {hot ? (
          <Options items={HOT_SORTS} selected={hot.filters.sort} label={s => s} onSelect={sort => hot.onFilters({ sort })} />
        ) : (
          <Options items={SORTS} selected={filters.sort} label={s => s} onSelect={sort => onFilters({ sort })} />
        )}

        {cuisines.length > 1 && (
          <>
            <Text style={styles.section}>나라</Text>
            <Options items={['전체', ...cuisines]} selected={cuisine} label={c => (c === '전체' ? 'ALL' : c)} onSelect={onCuisine} />
          </>
        )}

        <Text style={styles.section}>별점</Text>
        {hot ? (
          <Options items={HOT_RATINGS} selected={hot.filters.rating} label={r => r} onSelect={rating => hot.onFilters({ rating })} />
        ) : (
          <Options items={RATINGS} selected={filters.rating} label={r => r} onSelect={rating => onFilters({ rating })} />
        )}

        <View style={styles.switchRow}>
          <View style={styles.flex}>
            <Text style={styles.switchTitle}>{hot ? '확인된 레시피만' : '냉장고 재료로 만들기'}</Text>
          </View>
          <Switch
            accessibilityLabel={hot ? '확인된 레시피만' : '냉장고 재료로 만들기'}
            value={hot ? hot.filters.verified : filters.cookable}
            onValueChange={value => (hot ? hot.onFilters({ verified: value }) : onFilters({ cookable: value }))}
            trackColor={{ true: C.acc, false: C.line }}
            thumbColor={C.bg}
          />
        </View>

        <Button title={`${count}개 보기`} onPress={onClose} style={styles.done} />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: { padding: 16, paddingTop: 10, borderTopLeftRadius: 22, borderTopRightRadius: 22, backgroundColor: C.bg },
  grip: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, marginBottom: 12, backgroundColor: '#d4d4d8' },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: FS.large, fontFamily: F.b, color: C.ink },
  reset: { fontSize: FS.body, fontFamily: F.sb, color: C.sub },
  section: { marginTop: 16, fontSize: FS.body, fontFamily: F.b, color: C.ink },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 18 },
  flex: { flex: 1 },
  switchTitle: { fontSize: FS.body, fontFamily: F.b, color: C.ink },
  done: { marginTop: 18 },
});

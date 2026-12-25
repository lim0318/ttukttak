import { StyleSheet, View } from 'react-native';
import Sheet from './Sheet';
import Chip from './Chip';
import { HOT_SORTS, type HotSort } from '../flow/filters';

type Props = { visible: boolean; bottomInset: number; selected: HotSort; onSelect: (sort: HotSort) => void; onClose: () => void };

/** 인기 요리의 순서를 고르는 창. 고르면 닫힌다. */
export default function SortSheet({ visible, bottomInset, selected, onSelect, onClose }: Props) {
  return (
    <Sheet visible={visible} onClose={onClose} bottomInset={bottomInset} closeLabel="정렬 닫기" title="정렬">
      <View style={styles.options}>
        {HOT_SORTS.map(sort => (
          <Chip
            key={sort}
            label={sort}
            on={sort === selected}
            onPress={() => {
              onSelect(sort);
              onClose();
            }}
          />
        ))}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({ options: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingBottom: 16 } });

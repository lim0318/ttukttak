import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { C, F, S, FS } from '../theme';
import { reduced } from './motion';

type Props = {
  options: readonly string[];
  selected: string;
  onSelect: (option: string) => void;
  /** 이름 옆에 붙는 개수(프로필의 후기 1, 관심 1) */
  counts?: Record<string, number>;
};

// 글자 밑에 줄이 있는 전환 탭. 고른 쪽 밑의 검정 줄이 옆으로 미끄러진다.
export default function Segmented({ options, selected, onSelect, counts }: Props) {
  const index = Math.max(0, options.indexOf(selected));
  const [width, setWidth] = useState(0);
  const slide = useRef(new Animated.Value(index)).current;
  useEffect(() => {
    if (reduced()) slide.setValue(index);
    else Animated.spring(slide, { toValue: index, useNativeDriver: true, speed: 20, bounciness: 4 }).start();
  }, [index, slide]);
  const tab = width / options.length;
  const line = tab * 0.6;
  return (
    <View style={styles.bar} onLayout={e => setWidth(e.nativeEvent.layout.width)}>
      {options.map(option => {
        const on = option === selected;
        const count = counts?.[option];
        return (
          <Pressable
            key={option}
            accessibilityRole="button"
            accessibilityLabel={option}
            accessibilityState={{ selected: on }}
            style={styles.item}
            onPress={() => onSelect(option)}
          >
            <Text style={[styles.label, on && styles.onLabel]}>
              {option}
              {count !== undefined ? <Text style={on ? styles.count : styles.countOff}>{` ${count}`}</Text> : null}
            </Text>
          </Pressable>
        );
      })}
      {width > 0 && (
        <Animated.View style={[styles.line, { width: line, transform: [{ translateX: Animated.add(tab * 0.2, Animated.multiply(slide, tab)) }] }]} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', marginHorizontal: S.page, marginBottom: 12, borderBottomWidth: 1, borderBottomColor: C.line },
  item: { flex: 1, alignItems: 'center', paddingVertical: 12 },
  label: { fontSize: FS.body, fontFamily: F.b, color: C.sub },
  onLabel: { color: C.ink },
  count: { color: C.accent },
  countOff: { color: C.sub },
  line: { position: 'absolute', left: 0, bottom: -1, height: 3, borderRadius: 2, backgroundColor: C.ink },
});

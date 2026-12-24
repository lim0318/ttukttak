import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { C, F, FS } from '../theme';
import { Press } from './motion';

type Props = {
  options: readonly string[];
  selected: string;
  onSelect: (option: string) => void;
  /** 글자 위에 놓을 그림 */
  icon: (option: string, selected: boolean) => ReactNode;
  /** 글자를 숨길 탭(하트처럼 그림만 쓰는 탭). 글자는 접근성 이름으로 남는다. */
  hideLabel?: (option: string) => boolean;
};

// 그림 위에 짧은 글자가 있고, 고른 것에 밑줄이 있는 탭
export default function TopTabs({ options, selected, onSelect, icon, hideLabel }: Props) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bar} contentContainerStyle={styles.row}>
      {options.map(option => {
        const on = option === selected;
        return (
          <Press
            key={option}
            accessibilityRole="button"
            accessibilityLabel={option}
            accessibilityState={{ selected: on }}
            onPress={() => onSelect(option)}
            style={[styles.tab, on && styles.on]}
          >
            <View style={styles.icon}>{icon(option, on)}</View>
            <Text style={[styles.label, on && styles.onLabel]}>{hideLabel?.(option) ? '' : option}</Text>
          </Press>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  bar: { flexGrow: 0, flexShrink: 0, borderBottomWidth: 1, borderBottomColor: C.line },
  row: { paddingHorizontal: 8 },
  // 모든 탭의 높이를 같게 맞춰 밑줄이 한 줄로 이어지게 한다.
  tab: { minWidth: 50, alignItems: 'center', paddingHorizontal: 8, paddingTop: 8, paddingBottom: 6, borderBottomWidth: 3, borderBottomColor: 'transparent' },
  on: { borderBottomColor: C.acc },
  icon: { height: 26, justifyContent: 'center', alignItems: 'center' },
  label: { height: 16, marginTop: 2, fontSize: FS.micro, lineHeight: 16, fontFamily: F.r, color: C.sub },
  onLabel: { fontFamily: F.b, color: C.acc },
});

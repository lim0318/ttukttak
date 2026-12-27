import { StyleSheet, Text, View } from 'react-native';
import { dayLabel, fromDay, toDay, WEEKDAYS } from '../shared/week';
import { C, F, FS, listThumb, thumbFallback } from '../theme';
import Icon from './Icon';
import { FadeImage, Press } from './motion';

type Props = {
  today: string;
  selected: string;
  /** 펼치면 한 달, 접으면 고른 날이 든 한 주 */
  open: boolean;
  /** 날마다 만든 요리(완료)의 영상 */
  done: Record<string, string[]>;
  /** 날마다 만들 요리(예정)의 영상 */
  planned: Record<string, string[]>;
  onSelect: (day: string) => void;
  onToggle: () => void;
  onPage: (by: -1 | 1) => void;
  canNext: boolean;
};

/** 달력에 그릴 날들. 빈칸은 null 이고, 한 달은 늘 여섯 줄이라 높이가 바뀌지 않는다. */
function cellsOf(selected: string, open: boolean): (string | null)[] {
  const d = fromDay(selected);
  if (!open) return Array.from({ length: 7 }, (_, n) => toDay(new Date(d.getFullYear(), d.getMonth(), d.getDate() - d.getDay() + n)));
  const lead = new Date(d.getFullYear(), d.getMonth(), 1).getDay();
  const length = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  return Array.from({ length: 42 }, (_, n) => (n < lead || n >= lead + length ? null : toDay(new Date(d.getFullYear(), d.getMonth(), n - lead + 1))));
}

/** 요리가 있는 날에만 둥근 사진이 보인다. 완료는 선명하고, 예정만 있으면 연하다. */
export default function Calendar({ today, selected, open, done, planned, onSelect, onToggle, onPage, canNext }: Props) {
  const unit = open ? '달' : '주';
  return (
    <View style={styles.wrap}>
      <View style={styles.head}>
        <Text style={styles.title}>{`${fromDay(selected).getMonth() + 1}월`}</Text>
        <Press scaleTo={0.9} accessibilityRole="button" accessibilityLabel={`이전 ${unit}`} hitSlop={10} style={styles.arrow} onPress={() => onPage(-1)}>
          <View style={styles.back}><Icon name="next" size={20} color={C.idle} /></View>
        </Press>
        <Press scaleTo={0.9} accessibilityRole="button" accessibilityLabel={`다음 ${unit}`} accessibilityState={{ disabled: !canNext }} disabled={!canNext} hitSlop={10} style={[styles.arrow, !canNext && styles.off]} onPress={() => onPage(1)}>
          <Icon name="next" size={20} color={C.idle} />
        </Press>
      </View>
      <View style={styles.grid}>
        {WEEKDAYS.map(w => <Text key={w} style={[styles.cell, styles.weekday]}>{w}</Text>)}
        {cellsOf(selected, open).map((d, n) => {
          if (!d) return <View key={`blank${n}`} style={[styles.cell, styles.box]} />;
          const made = done[d]?.length ?? 0;
          const will = planned[d]?.length ?? 0;
          const photo = done[d]?.[0] ?? planned[d]?.[0];
          const on = d === selected;
          return (
            <View key={d} style={[styles.cell, styles.box]}>
              <Press
                scaleTo={0.9}
                accessibilityRole="button"
                accessibilityLabel={`${dayLabel(d)}${made ? ` 완료 ${made}개` : ''}${will ? ` 예정 ${will}개` : ''}`}
                accessibilityState={{ selected: on }}
                style={[styles.ring, on && styles.ringOn]}
                onPress={() => onSelect(d)}
              >
                <View style={[styles.day, on && !photo && styles.dayOn]}>
                  {!!photo && <FadeImage style={[styles.fill, !made && styles.faint]} source={{ uri: thumbFallback(listThumb(photo)) }} />}
                  {made > 0 && <View style={[styles.fill, styles.shade]} />}
                  <Text style={[styles.num, d === today && !photo && styles.now, (made > 0 || (on && !photo)) && styles.light]}>{fromDay(d).getDate()}</Text>
                </View>
              </Press>
            </View>
          );
        })}
      </View>
      <Press scaleTo={0.9} accessibilityRole="button" accessibilityLabel={open ? '달력 접기' : '달력 펼치기'} hitSlop={8} style={styles.toggle} onPress={onToggle}>
        <View style={open && styles.up}><Icon name="down" size={16} color={C.grip} weight="bold" /></View>
      </Press>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: 14 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 8, paddingBottom: 14 },
  title: { flex: 1, fontSize: FS.display, letterSpacing: -0.3, fontFamily: F.b, color: C.ink },
  arrow: { padding: 2 },
  back: { transform: [{ scaleX: -1 }] },
  up: { transform: [{ scaleY: -1 }] },
  off: { opacity: 0.25 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%` },
  weekday: { paddingBottom: 6, textAlign: 'center', fontSize: FS.micro, fontFamily: F.r, color: C.idle },
  box: { height: 46, alignItems: 'center', justifyContent: 'center' },
  ring: { width: 44, height: 44, borderRadius: 16, borderWidth: 2, borderColor: 'transparent', alignItems: 'center', justifyContent: 'center' },
  ringOn: { borderColor: C.ink },
  day: { width: 36, height: 36, borderRadius: 12, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  dayOn: { backgroundColor: C.ink },
  fill: { position: 'absolute', width: '100%', height: '100%' },
  faint: { opacity: 0.35 },
  shade: { backgroundColor: 'rgba(0,0,0,0.22)' },
  num: { fontSize: FS.body - 1, fontFamily: F.sb, color: C.ink },
  now: { color: C.edited, fontFamily: F.b },
  light: { color: C.onAcc },
  toggle: { alignSelf: 'center', paddingVertical: 4, paddingHorizontal: 24 },
});

import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { dayLabel, fromDay, isPast, planDays, WEEKDAYS } from '../shared/week';
import { C, F, FS, R } from '../theme';
import Button from './Button';
import Sheet from './Sheet';

type Props = {
  title: string;
  subtitle?: string;
  /** 이미 메뉴가 있는 날(YYYY-MM-DD) */
  marked: string[];
  /** 테스트에서 오늘을 정할 때만 넘긴다. */
  today?: Date;
  bottomInset: number;
  onConfirm: (days: string[]) => void;
  onClose: () => void;
};

// "메뉴에 넣기" 창. 이번 주와 다음 주 14일 중 하나 이상을 골라 넣는다.
export default function DayPickerSheet({ title, subtitle, marked, today = new Date(), bottomInset, onConfirm, onClose }: Props) {
  const [picked, setPicked] = useState<string[]>([]);
  const days = planDays(today);
  const toggle = (day: string) => setPicked(p => (p.includes(day) ? p.filter(d => d !== day) : [...p, day].sort()));
  const names = picked.map(d => WEEKDAYS[fromDay(d).getDay()]).join(', ');

  const week = (label: string, list: string[]) => (
    <>
      <Text style={styles.week}>{label}</Text>
      <View style={styles.cells}>
        {list.map(day => {
          const past = isPast(day, today);
          const on = picked.includes(day);
          const has = marked.includes(day);
          const d = fromDay(day);
          return (
            <Pressable
              key={day}
              accessibilityRole="button"
              accessibilityLabel={`${dayLabel(day)}${has ? ' 메뉴 있음' : ''}`}
              accessibilityState={{ selected: on, disabled: past }}
              disabled={past}
              style={[styles.cell, on && styles.on, past && styles.past]}
              onPress={() => toggle(day)}
            >
              <Text style={[styles.weekday, on && styles.onText]}>{WEEKDAYS[d.getDay()]}</Text>
              <Text style={[styles.num, on && styles.onText]}>{d.getDate()}</Text>
              <View style={[styles.dot, has && styles.dotOn]} />
            </Pressable>
          );
        })}
      </View>
    </>
  );

  return (
    <Sheet visible onClose={onClose} bottomInset={bottomInset} title={title} subtitle={subtitle}>
      {week('이번 주', days.slice(0, 7))}
      {week('다음 주', days.slice(7))}
      <Button
        title={picked.length > 0 ? `${names}에 넣기` : '넣기'}
        disabled={picked.length === 0}
        onPress={() => onConfirm(picked)}
        style={styles.confirm}
      />
      <Text style={styles.hint}>점은 이 요리가 이미 든 날이에요. 같은 요리를 여러 날 고를 수 있어요.</Text>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  week: { marginTop: 12, fontSize: FS.body, fontFamily: F.b, color: C.ink },
  cells: { flexDirection: 'row', gap: 6, marginTop: 8 },
  cell: { flex: 1, height: 58, borderRadius: R.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: C.band },
  on: { backgroundColor: C.acc },
  past: { opacity: 0.35 },
  weekday: { fontSize: FS.small, fontFamily: F.r, color: C.sub },
  num: { fontSize: FS.lead, fontFamily: F.b, color: C.ink },
  onText: { color: C.onAcc },
  dot: { width: 5, height: 5, borderRadius: 3, marginTop: 2, backgroundColor: 'transparent' },
  dotOn: { backgroundColor: C.accent },
  confirm: { marginTop: 16 },
  hint: { marginTop: 8, textAlign: 'center', fontSize: FS.small, fontFamily: F.r, color: C.sub },
});

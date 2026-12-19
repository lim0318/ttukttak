import { useState, useSyncExternalStore } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Player from '../player/Player';
import { cancelTimer, getTimers, startTimer, subscribeTimers } from '../flow/timers';
import { scaleText } from '../shared/amount';
import { clock, findTimes, spoken } from '../shared/time';
import { adjustStep } from '../db/recipes';
import type { Recipe } from '../shared/recipe';
import { C, F, FS, R, S } from '../theme';
import { NO_EMBED_NOTICE } from '../shared/notice';
import { Pop } from './motion';
import Button from './Button';
import Icon from './Icon';
import { amountLabel, stepIngredients } from './format';

type Props = {
  recipe: Recipe;
  onChange: (recipe: Recipe) => void;
  factor?: number;
  loop?: boolean;
  fontScale?: number;
  rate?: number;
  onRate?: (rate: number) => void;
};

const RATES = [0.5, 0.75, 1, 1.25, 1.5];

// 요리하는 동안 넣은 재료. 화면을 나갔다 와도 앱이 켜져 있으면 남는다.
const added = new Map<string, string[]>();

const NUDGES = [
  ['시작 -2초', 'startSec', -2],
  ['시작 +2초', 'startSec', 2],
  ['끝 -2초', 'endSec', -2],
  ['끝 +2초', 'endSec', 2],
] as const;

export default function CookView({ recipe, onChange, factor = 1, loop = true, fontScale = 1, rate = 1, onRate }: Props) {
  const [index, setIndex] = useState(0);
  const [showAll, setShowAll] = useState(false);
  const [failed, setFailed] = useState(false);
  const [nudging, setNudging] = useState(false);
  const step = recipe.steps[index];
  const timers = useSyncExternalStore(subscribeTimers, getTimers);
  const [checked, setChecked] = useState<string[]>(() => added.get(recipe.videoId) ?? []);
  const times = [...new Set([step.text, ...(step.details ?? []), step.tip ?? ''].flatMap(findTimes))];
  const toggle = (label: string) => {
    const next = checked.includes(label) ? checked.filter(c => c !== label) : [...checked, label];
    added.set(recipe.videoId, next);
    setChecked(next);
  };
  const ingredient = (label: string, key: number, style: object[], pill = false) => {
    const on = checked.includes(label);
    return (
      <Pressable
        key={key}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: on }}
        accessibilityLabel={label}
        style={pill ? [styles.pill, on && styles.pillOn] : styles.check}
        onPress={() => toggle(label)}
      >
        <Pop on={on}>
          <Icon name={on ? 'check-circle' : 'circle'} size={pill ? 20 : 24} weight={on ? 'fill' : 'regular'} color={on ? C.acc : C.sub} />
        </Pop>
        <Text style={[...style, !pill && styles.flex, on && styles.added]}>{label}</Text>
      </Pressable>
    );
  };
  // 퍼가기가 막힌 영상은 저장할 때 알았거나, 재생하다가 알게 된다.
  const blocked = recipe.noEmbed || failed;
  const size = (n: number) => ({ fontSize: n * fontScale, lineHeight: n * fontScale * 1.45 });

  return (
    <View style={styles.screen}>
      {blocked ? (
        <View style={styles.failed}>
          <Text style={styles.notice}>
            {recipe.noEmbed ? NO_EMBED_NOTICE : '이 영상은 앱 안에서 재생할 수 없어요.'}
          </Text>
          <Button size="xl"
            title="이 장면 유튜브에서 보기"
            onPress={() => Linking.openURL(`https://youtu.be/${recipe.videoId}?t=${step.startSec}`)}
          />
        </View>
      ) : (
        <Player
          videoId={recipe.videoId}
          startSec={step.startSec}
          endSec={step.endSec}
          loop={loop}
          rate={rate}
          onError={() => setFailed(true)}
        />
      )}
      {!blocked && (
        <View style={styles.rates}>
          {RATES.map(r => (
            <Pressable
              key={r}
              accessibilityRole="button"
              accessibilityLabel={`${r}배속`}
              accessibilityState={{ selected: r === rate }}
              style={[styles.rate, r === rate && styles.rateOn]}
              onPress={() => onRate?.(r)}
            >
              <Text style={[styles.rateText, r === rate && styles.rateTextOn]}>{`${r}x`}</Text>
            </Pressable>
          ))}
        </View>
      )}
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.count}>{`${index + 1} / ${recipe.steps.length}단계${step.dish ? ` · ${step.dish}` : ''}`}</Text>
        <View style={styles.bar}>
          {recipe.steps.map((_, n) => (
            <View key={n} style={[styles.seg, n <= index && styles.done]} />
          ))}
        </View>
        <View style={styles.card}>
          <Text style={[styles.title, size(24)]}>{scaleText(step.text, factor)}</Text>
          <View style={styles.pills}>
            {stepIngredients(recipe, step, factor).map((label, n) => ingredient(label, n, [styles.ingredient, size(16)], true))}
          </View>
          {(step.details ?? []).map((detail, n) => (
            <Text key={n} style={[styles.body, size(17)]}>{`• ${scaleText(detail, factor)}`}</Text>
          ))}
          {step.tip ? <Text style={[styles.body, size(17)]}>{`팁: ${scaleText(step.tip, factor)}`}</Text> : null}
        </View>
        {(times.length > 0 || !blocked) && (
          <View style={styles.row}>
            {times.map(seconds => (
              <Button
                key={seconds}
                size="xl"
                kind="sub"
                title={`${spoken(seconds)} 타이머`}
                style={styles.grow}
                onPress={() => startTimer(`${index + 1}단계`, seconds)}
              />
            ))}
            {!blocked && (
              <Button size="xl" kind="sub" title="장면 ±2초" style={styles.grow} onPress={() => setNudging(!nudging)} />
            )}
          </View>
        )}
        {!blocked && nudging && (
          <View style={styles.row}>
            {NUDGES.map(([title, field, delta]) => (
              <Button
                key={title}
                title={title}
                kind="sub"
                style={styles.nudge}
                onPress={() => onChange(adjustStep(recipe, index, field, delta))}
              />
            ))}
          </View>
        )}
        <Button size="xl" title={showAll ? '재료 접기' : '재료 전체 보기'} kind="sub" onPress={() => setShowAll(!showAll)} />
        {showAll &&
          recipe.ingredients.map((i, n) => ingredient(amountLabel(i, factor), n, [styles.body, size(17)]))}
      </ScrollView>
      {timers.map(timer => (
        <View key={timer.id} style={[styles.timer, timer.left === 0 && styles.timerDone]}>
          <Text style={styles.timerLabel}>{timer.label}</Text>
          <Text style={styles.timerLeft}>{timer.left > 0 ? clock(timer.left) : '끝났어요'}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${timer.label} 타이머 지우기`}
            hitSlop={14}
            onPress={() => cancelTimer(timer.id)}
          >
            <Icon name="x" size={22} color={C.onAcc} />
          </Pressable>
        </View>
      ))}
      <View style={styles.nav}>
        <Button size="xl" title="이전" kind="sub" style={styles.prev} disabled={index === 0} onPress={() => setIndex(index - 1)} />
        <Button size="xl"
          title="다음"
          style={styles.next}
          disabled={index === recipe.steps.length - 1}
          onPress={() => setIndex(index + 1)}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  failed: { padding: 20, gap: 12 },
  notice: { fontSize: FS.body, lineHeight: 23, fontFamily: F.r, color: C.sub },
  content: { padding: 20, gap: 10 },
  rates: { flexDirection: 'row', gap: 6, paddingHorizontal: S.page, paddingTop: 12 },
  rate: { flex: 1, minHeight: 38, borderRadius: R.pill, backgroundColor: C.soft, alignItems: 'center', justifyContent: 'center' },
  rateOn: { backgroundColor: C.acc },
  rateText: { fontSize: FS.body, fontFamily: F.sb, color: C.ink },
  rateTextOn: { color: C.onAcc },
  bar: { flexDirection: 'row', gap: 4 },
  seg: { flex: 1, height: 4, borderRadius: 2, backgroundColor: C.line },
  done: { backgroundColor: C.acc },
  count: { fontSize: FS.caption, fontFamily: F.sb, color: C.sub },
  card: { gap: 12, padding: 16, borderRadius: R.lg, backgroundColor: C.soft },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 40, paddingHorizontal: 14, borderRadius: R.pill, borderWidth: 1, borderColor: C.line, backgroundColor: C.bg },
  pillOn: { backgroundColor: C.band },
  grow: { flex: 1 },
  nudge: { flexBasis: '47%', flexGrow: 1 },
  title: { fontFamily: F.b, color: C.ink },
  ingredient: { fontFamily: F.b, color: C.acc },
  body: { fontFamily: F.r, color: C.ink },
  check: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 40 },
  flex: { flex: 1 },
  added: { color: C.sub, textDecorationLine: 'line-through' },
  timer: { flexDirection: 'row', alignItems: 'center', gap: 14, marginHorizontal: S.page, marginTop: 6, paddingHorizontal: 16, paddingVertical: 10, borderRadius: R.md, backgroundColor: C.ink },
  timerDone: { backgroundColor: C.danger },
  timerLabel: { fontSize: FS.body, fontFamily: F.sb, color: C.onAcc },
  timerLeft: { flex: 1, fontSize: FS.display, fontFamily: F.b, color: C.onAcc },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  nav: { flexDirection: 'row', gap: 12, padding: 12 },
  prev: { flex: 1, minHeight: 68 },
  next: { flex: 2, minHeight: 68 },
});

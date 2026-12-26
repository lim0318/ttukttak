import { useEffect, useState, useSyncExternalStore } from 'react';
import { Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Player from '../player/Player';
import { cancelTimer, getTimers, restoreTimer, startTimer, subscribeTimers, type Timer } from '../flow/timers';
import { scaleAmount, scaleText } from '../shared/amount';
import { clock, findTimes, spoken } from '../shared/time';
import { adjustStep } from '../db/recipes';
import type { Ingredient, Recipe } from '../shared/recipe';
import { C, DARK, F, FS, R, S } from '../theme';
import { NO_EMBED_NOTICE } from '../shared/notice';
import { keepWords } from './keepWords';
import { Pop, Press } from './motion';
import Button from './Button';
import { currentSnack, hideSnack, showConfirm, showSnack } from './dialogs';
import { displayName } from '../shared/title';
import Icon from './Icon';
import { useVoice } from './useVoice';
import type { Command } from '../flow/voiceCommand';
import { amountLabel } from './format';
import Sheet, { SheetRow } from './Sheet';
import { tick } from '../flow/haptic';

type Props = {
  recipe: Recipe;
  onChange: (recipe: Recipe) => void;
  factor?: number;
  loop?: boolean;
  fontScale?: number;
  rate?: number;
  onRate?: (rate: number) => void;
  /** 마지막 단계에서 "다 만들었어요"를 눌렀을 때 */
  onFinish?: () => void;
  /** 왼쪽 위의 ✕ */
  onClose?: () => void;
  /** 말로 넘기기를 알리는 말풍선을 보인다 */
  voiceTip?: boolean;
  /** 켜기 전에 설명 창에서 확인받는다(처음 한 번) */
  askVoice?: boolean;
  onVoiceAgree?: () => void;
};

// 듣는 동안 보여주는, 알아듣는 말
const SAY = ['다음', '이전', '타이머', '멈춰', '재생'];

const HEARD: Record<Command, string> = { next: '다음', prev: '이전', timer: '타이머', pause: '멈춰', play: '재생' };

const RATES = [0.5, 0.75, 1, 1.25, 1.5];

type Line = { name: string; amount: string; label: string };

// 요리하는 동안 넣은 재료. 화면을 나갔다 와도 앱이 켜져 있으면 남는다.
const added = new Map<string, string[]>();
// 마지막으로 보던 단계. 화면을 나갔다 와도 앱이 켜져 있으면 이어서 한다.
const reached = new Map<string, number>();

/** 그 요리의 진행(보던 단계, 넣은 재료)을 지운다. */
export function forgetCooking(videoId: string) {
  added.delete(videoId);
  reached.delete(videoId);
}

const NUDGES = [
  ['시작 -2초', 'startSec', -2],
  ['시작 +2초', 'startSec', 2],
  ['끝 -2초', 'endSec', -2],
  ['끝 +2초', 'endSec', 2],
] as const;

export default function CookView({ recipe, onChange, factor = 1, loop = true, fontScale = 1, rate = 1, onRate, onFinish, onClose, voiceTip, askVoice, onVoiceAgree }: Props) {
  const [picking, setPicking] = useState(false);
  const [index, setIndex] = useState(() => Math.min(reached.get(recipe.videoId) ?? 0, Math.max(0, recipe.steps.length - 1)));
  const go = (next: number) => {
    reached.set(recipe.videoId, next);
    setIndex(next);
  };
  // 이어서 하는 것이면 알리고, 처음부터 할 길을 둔다. 화면에 들어올 때 한 번만.
  useEffect(() => {
    if (index === 0) return;
    const text = `${index + 1}단계부터 이어서 해요`;
    showSnack(text, { label: '처음부터', onPress: () => go(0) });
    return () => {
      if (currentSnack()?.text === text) hideSnack();
    };
  }, []);
  const [showAll, setShowAll] = useState(false);
  const [failed, setFailed] = useState(false);
  const [nudging, setNudging] = useState(false);
  const step = recipe.steps[index];
  const timers = useSyncExternalStore(subscribeTimers, getTimers);
  const [checked, setChecked] = useState<string[]>(() => added.get(recipe.videoId) ?? []);
  const times = [...new Set([step.text, ...(step.details ?? []), step.tip ?? ''].flatMap(findTimes))];
  const toggle = (label: string) => {
    tick();
    const next = checked.includes(label) ? checked.filter(c => c !== label) : [...checked, label];
    added.set(recipe.videoId, next);
    setChecked(next);
  };
  // 네모 칸에 체크하는 재료 한 줄. 이름은 왼쪽, 분량은 오른쪽.
  const ingredient = ({ name, amount, label }: Line, key: number) => {
    const on = checked.includes(label);
    return (
      <Press
        key={key}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: on }}
        accessibilityLabel={label}
        style={styles.check}
        onPress={() => toggle(label)}
      >
        <Pop on={on}>
          <View style={[styles.box, on && styles.boxOn]}>{on ? <Icon name="check" size={14} weight="bold" color={C.ink} /> : null}</View>
        </Pop>
        <Text style={[styles.ingredient, size(15), styles.flex, on && styles.added]}>{name}</Text>
        {amount ? <Text style={[styles.amount, size(13)]}>{amount}</Text> : null}
      </Press>
    );
  };
  const line = (name: string, found?: Ingredient): Line => ({
    name,
    amount: found ? (found.amount ? (scaleAmount(found.amount, factor) ?? found.amount) : '분량 안 나옴') : '',
    label: found ? amountLabel(found, factor) : name,
  });
  const lines = showAll
    ? recipe.ingredients.map(i => line(i.name, i))
    : step.ingredients.map(name => line(name, recipe.ingredients.find(i => i.name === name && i.dish === step.dish)));
  const time = (seconds: number) => startTimer(`${index + 1}단계`, seconds, { videoId: recipe.videoId, dish: displayName(recipe) });
  // 말로 시킨 영상 조작. 같은 말을 두 번 해도 다시 전해지게 번호를 매긴다.
  const [control, setControl] = useState<{ name: 'pause' | 'play'; n: number }>();
  // 방금 알아들은 말. 카드에서 잠깐 알려 준다. 같은 말이 잇달아 와도 다시 1초를 센다.
  const [heard, setHeard] = useState<{ word: string }>();
  useEffect(() => {
    if (!heard) return;
    const id = setTimeout(() => setHeard(undefined), 1000);
    return () => clearTimeout(id);
  }, [heard]);
  const obey = (command: Command) => {
    setHeard({ word: HEARD[command] });
    if (command === 'next') {
      if (index < recipe.steps.length - 1) go(index + 1);
      else showSnack('마지막 단계예요');
    } else if (command === 'prev') {
      if (index > 0) go(index - 1);
    } else if (command === 'timer') {
      if (times.length > 0) time(times[0]);
      else showSnack('이 단계에는 타이머가 없어요');
    } else setControl(c => ({ name: command, n: (c?.n ?? 0) + 1 }));
  };
  const voice = useVoice(obey);
  const [tip, setTip] = useState(!!voiceTip);
  const [agreed, setAgreed] = useState(!askVoice);
  const pressVoice = () => {
    setTip(false);
    if (agreed || voice.listening) return void voice.toggle();
    showConfirm({
      title: '말로 넘기기',
      message: '손 안 대고 “다음”이라고 말해 단계를 넘겨요. 듣는 동안 영상 소리는 꺼지고, 음성은 휴대폰의 음성 인식(구글 등)이 처리해요.',
      confirmLabel: '켜기',
      onConfirm: () => {
        setAgreed(true);
        onVoiceAgree?.();
        voice.toggle();
      },
    });
  };
  // 도는 타이머는 잘못 지우면 다시 잴 수 없어서 되돌릴 수 있게 한다.
  const removeTimer = (timer: Timer) => {
    cancelTimer(timer.id);
    if (timer.left > 0) showSnack('타이머를 삭제했어요', { label: '되돌리기', onPress: () => restoreTimer(timer) });
  };
  const finish = () => {
    // 다 만들었으니 다음에는 처음부터, 넣은 재료 표시도 없이 시작한다.
    forgetCooking(recipe.videoId);
    onFinish?.();
  };
  // 퍼가기가 막힌 영상은 저장할 때 알았거나, 재생하다가 알게 된다.
  const blocked = recipe.noEmbed || failed;
  const size = (n: number) => ({ fontSize: n * fontScale, lineHeight: n * fontScale * 1.45 });

  const toggleAll = <Button kind="dark" title={showAll ? '재료 접기' : '재료 전체 보기'} style={styles.all} onPress={() => setShowAll(!showAll)} />;

  return (
    <View style={styles.screen}>
      <View style={styles.head}>
        <Press scaleTo={0.9} accessibilityRole="button" accessibilityLabel="요리 닫기" hitSlop={12} onPress={onClose}>
          <Icon name="x" size={24} color={DARK.ink} />
        </Press>
        <Text style={styles.dish} numberOfLines={1}>{displayName(recipe)}</Text>
        <Press scaleTo={0.9} accessibilityRole="button" accessibilityLabel={voice.listening ? '말로 넘기기 끄기' : '말로 넘기기 켜기'} hitSlop={8} style={[styles.voice, voice.listening && styles.voiceOn]} onPress={pressVoice}>
          <Icon name="mic" size={15} weight="bold" color={voice.listening ? C.ink : DARK.ink} />
          <Text style={[styles.voiceText, voice.listening && styles.voiceTextOn]}>{voice.listening ? '말로 넘기는 중' : '말로 넘기기'}</Text>
        </Press>
        {!blocked && (
          <Press scaleTo={0.9} accessibilityRole="button" accessibilityLabel={`재생 속도 ${rate}배`} hitSlop={12} onPress={() => setPicking(true)}>
            <Text style={styles.rate}>{`${rate}배`}</Text>
          </Press>
        )}
      </View>
      {/* 영상 위에는 아무것도 겹치지 않으므로 말풍선도 한 줄을 차지한다. */}
      {tip && (
        <Press scaleTo={0.95} accessibilityRole="button" accessibilityLabel="안내 닫기" style={styles.tip} onPress={() => setTip(false)}>
          <Text style={styles.tipText}>손 안 대고 말로 넘겨 보세요</Text>
          <Icon name="x" size={12} weight="bold" color={C.ink} />
        </Press>
      )}
      {voice.listening && (
        <View style={[styles.listening, heard && styles.hit]}>
          <View style={styles.listenHead}>
            <Icon name={heard ? 'check' : 'mic'} size={16} weight="bold" color={C.accent} />
            <Text style={[styles.listenTitle, heard && styles.hitTitle]}>{heard ? `“${heard.word}” 알아들었어요` : '듣는 중'}</Text>
            {!blocked && <Text style={styles.listenNote}>영상 소리 꺼짐</Text>}
          </View>
          <View style={styles.words}>
            {SAY.map(word => <Text key={word} style={[styles.word, heard?.word === word && styles.wordHit]}>{word}</Text>)}
          </View>
        </View>
      )}
      {blocked ? (
        <View style={styles.failed}>
          <View style={styles.why}>
            <View style={styles.dot} />
            <Text style={styles.whyText}>{keepWords(recipe.noEmbed ? NO_EMBED_NOTICE : '이 영상은 앱 안에서 재생할 수 없어요.')}</Text>
          </View>
          <Button
            size="xl"
            kind="accent"
            title="이 장면 유튜브에서 보기"
            onPress={() => Linking.openURL(`https://youtu.be/${recipe.videoId}?t=${step.startSec}`)}
          />
        </View>
      ) : (
        <View>
          <Player
            videoId={recipe.videoId}
            startSec={step.startSec}
            endSec={step.endSec}
            loop={loop}
            rate={rate}
            // 영상 속 말을 명령으로 듣지 않게 듣는 동안은 소리를 끈다.
            muted={voice.listening}
            control={control}
            onError={() => setFailed(true)}
          />
        </View>
      )}
      <ScrollView contentContainerStyle={styles.content}>
        {!blocked && (
          <View style={styles.loop}>
            <Text style={styles.loopText}>{`↻ ${clock(step.startSec)} – ${clock(step.endSec)}${loop ? ' 반복 중' : ''}`}</Text>
          </View>
        )}
        <View style={styles.bar}>
          {recipe.steps.map((_, n) => (
            <View key={n} style={[styles.seg, n <= index && styles.done]} />
          ))}
        </View>
        <Text numberOfLines={1} style={styles.count}>{`${recipe.steps.length}단계 중 ${index + 1}단계${step.dish ? ` · ${step.dish}` : ''}`}</Text>
        <Text style={[styles.title, size(26)]}>{keepWords(scaleText(step.text, factor))}</Text>
        {(step.details ?? []).map((detail, n) => (
          <Text key={n} style={[styles.body, size(15)]}>{keepWords(`• ${scaleText(detail, factor)}`)}</Text>
        ))}
        {step.tip ? <Text style={[styles.body, size(15)]}>{keepWords(`팁: ${scaleText(step.tip, factor)}`)}</Text> : null}
        {(times.length > 0 || !blocked) && (
          <View style={styles.row}>
            {times.map(seconds => (
              <Button
                key={seconds}
                kind="dark"
                icon={<Icon name="clock" size={16} color={DARK.ink} />}
                title={`${spoken(seconds)} 타이머`}
                style={styles.grow}
                onPress={() => time(seconds)}
              />
            ))}
            {!blocked && <Button kind="dark" title="장면 맞추기" style={styles.grow} onPress={() => setNudging(!nudging)} />}
          </View>
        )}
        {!blocked && nudging && (
          <View style={styles.row}>
            {NUDGES.map(([title, field, delta]) => (
              <Button
                key={title}
                title={title}
                kind="dark"
                style={styles.nudge}
                onPress={() => onChange(adjustStep(recipe, index, field, delta))}
              />
            ))}
          </View>
        )}
        {showAll && toggleAll}
        {lines.length > 0 && <View style={styles.card}>{lines.map(ingredient)}</View>}
        {!showAll && toggleAll}
      </ScrollView>
      {timers.map(timer => (
        <View key={timer.id} style={[styles.timer, timer.left === 0 && styles.timerDone]}>
          <Text style={[styles.timerLabel, timer.left === 0 && styles.onDanger]}>{timer.videoId && timer.videoId !== recipe.videoId ? `${timer.dish} ${timer.label}` : timer.label}</Text>
          <Text style={[styles.timerLeft, timer.left === 0 && styles.onDanger]}>{timer.left > 0 ? clock(timer.left) : '끝났어요'}</Text>
          <Press scaleTo={0.9}
            accessibilityRole="button"
            accessibilityLabel={`${timer.label} 타이머 지우기`}
            hitSlop={14}
            onPress={() => removeTimer(timer)}
          >
            <Icon name="x" size={22} color={timer.left === 0 ? C.onAcc : C.ink} />
          </Press>
        </View>
      ))}
      <View style={styles.nav}>
        <Button title="이전" kind="dark" style={styles.prev} disabled={index === 0} onPress={() => go(index - 1)} />
        {index === recipe.steps.length - 1 ? (
          <Button title="다 만들었어요" kind="accent" style={styles.next} onPress={finish} />
        ) : (
          <Button title="다음 단계" kind="accent" style={styles.next} onPress={() => go(index + 1)} />
        )}
      </View>
      {picking && <SpeedSheet rate={rate} onPick={r => onRate?.(r)} onClose={() => setPicking(false)} />}
    </View>
  );
}

// 재생 속도는 위의 "1x"를 눌러 고른다.
function SpeedSheet({ rate, onPick, onClose }: { rate: number; onPick: (rate: number) => void; onClose: () => void }) {
  const { bottom } = useSafeAreaInsets();
  return (
    <Sheet visible onClose={onClose} bottomInset={bottom} title="재생 속도">
      {RATES.map(r => (
        <SheetRow
          key={r}
          label={`${r}배`}
          selected={r === rate}
          onPress={() => {
            onClose();
            onPick(r);
          }}
        />
      ))}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: DARK.bg },
  head: { height: 48, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: S.page },
  dish: { flex: 1, fontSize: FS.lead, fontFamily: F.b, color: DARK.ink },
  voice: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 11, paddingVertical: 6, borderRadius: R.pill, borderWidth: 1, borderColor: DARK.box },
  voiceOn: { borderColor: C.accent, backgroundColor: C.accent },
  voiceText: { fontSize: FS.caption, fontFamily: F.b, color: DARK.ink },
  voiceTextOn: { color: C.ink },
  tip: { alignSelf: 'flex-end', flexDirection: 'row', alignItems: 'center', gap: 8, marginRight: S.page, marginBottom: 8, paddingHorizontal: 12, paddingVertical: 8, borderRadius: R.md, backgroundColor: C.accent },
  tipText: { fontSize: FS.caption, fontFamily: F.b, color: C.ink },
  listening: { marginHorizontal: 12, marginBottom: 10, paddingHorizontal: 14, paddingVertical: 12, borderRadius: R.lg, borderWidth: 1.5, borderColor: 'transparent', backgroundColor: DARK.card },
  hit: { borderColor: C.accent },
  hitTitle: { color: C.accent },
  wordHit: { backgroundColor: C.accent, color: C.ink },
  listenHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  listenTitle: { flex: 1, fontSize: FS.body - 1, fontFamily: F.b, color: DARK.ink },
  listenNote: { fontSize: FS.small, fontFamily: F.r, color: DARK.sub },
  words: { flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginTop: 10 },
  word: { overflow: 'hidden', paddingHorizontal: 10, paddingVertical: 5, borderRadius: R.pill, backgroundColor: DARK.rest, fontSize: FS.caption, fontFamily: F.sb, color: DARK.ink },
  rate: { fontSize: FS.body, fontFamily: F.b, color: DARK.ink },
  failed: { paddingHorizontal: S.page, paddingTop: 8, gap: 12 },
  why: { flexDirection: 'row', gap: 8 },
  dot: { width: 7, height: 7, marginTop: 7, borderRadius: 4, backgroundColor: C.dangerOnDark },
  whyText: { flex: 1, fontSize: FS.body, lineHeight: 22, fontFamily: F.sb, color: DARK.ink },
  content: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 16, gap: 12 },
  bar: { flexDirection: 'row', gap: 5 },
  seg: { flex: 1, height: 4, borderRadius: 2, backgroundColor: DARK.rest },
  done: { backgroundColor: C.accent },
  count: { fontSize: FS.body - 1, fontFamily: F.r, color: DARK.sub },
  title: { fontFamily: F.b, color: DARK.ink },
  body: { fontFamily: F.r, color: DARK.sub },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  grow: { flex: 1, minHeight: 48, borderRadius: R.md },
  nudge: { flexBasis: '47%', flexGrow: 1, minHeight: 42, borderRadius: R.md },
  all: { minHeight: 48, borderRadius: R.md },
  check: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 },
  box: { width: 24, height: 24, borderRadius: 8, borderWidth: 2, borderColor: DARK.box, alignItems: 'center', justifyContent: 'center' },
  boxOn: { borderColor: C.accent, backgroundColor: C.accent },
  ingredient: { fontFamily: F.b, color: DARK.ink },
  amount: { maxWidth: '45%', textAlign: 'right', fontFamily: F.r, color: DARK.sub },
  flex: { flex: 1 },
  loop: { alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 7, borderRadius: R.pill, backgroundColor: DARK.button },
  loopText: { fontSize: FS.caption, fontFamily: F.sb, color: DARK.ink },
  card: { paddingHorizontal: 16, paddingVertical: 2, borderRadius: R.lg, backgroundColor: DARK.card },
  added: { color: DARK.box, textDecorationLine: 'line-through' },
  timer: { flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: S.page, marginTop: 6, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 12, backgroundColor: C.bg },
  timerDone: { backgroundColor: C.danger },
  timerLabel: { fontSize: FS.body, fontFamily: F.sb, color: C.ink },
  timerLeft: { flex: 1, fontSize: FS.head, fontFamily: F.b, color: C.ink },
  onDanger: { color: C.onAcc },
  nav: { flexDirection: 'row', gap: 10, paddingHorizontal: S.page, paddingVertical: 10 },
  prev: { width: 104, minHeight: 54, borderRadius: R.lg },
  next: { flex: 1, minHeight: 54, borderRadius: R.lg },
});

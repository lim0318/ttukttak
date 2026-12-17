import { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Player from '../player/Player';
import { scaleText } from '../shared/amount';
import { adjustStep } from '../db/recipes';
import type { Recipe } from '../shared/recipe';
import { C, F } from '../theme';
import { NO_EMBED_NOTICE } from '../shared/notice';
import Button from './Button';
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
  const step = recipe.steps[index];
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
          <Button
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
        <View style={styles.bar}>
          {recipe.steps.map((_, n) => (
            <View key={n} style={[styles.seg, n <= index && styles.done]} />
          ))}
        </View>
        <Text style={styles.count}>{`${recipe.steps.length}단계 중 ${index + 1}단계`}</Text>
        {step.dish ? <Text style={styles.count}>{step.dish}</Text> : null}
        <Text style={[styles.title, size(26)]}>{scaleText(step.text, factor)}</Text>
        {stepIngredients(recipe, step, factor).map((label, n) => (
          <Text key={n} style={[styles.ingredient, size(19)]}>{label}</Text>
        ))}
        {(step.details ?? []).map((detail, n) => (
          <Text key={n} style={[styles.body, size(17)]}>{`• ${scaleText(detail, factor)}`}</Text>
        ))}
        {step.tip ? <Text style={[styles.body, size(17)]}>{`팁: ${scaleText(step.tip, factor)}`}</Text> : null}
        {!blocked && (
          <View style={styles.row}>
            {NUDGES.map(([title, field, delta]) => (
              <Button
                key={title}
                title={title}
                kind="sub"
                onPress={() => onChange(adjustStep(recipe, index, field, delta))}
              />
            ))}
          </View>
        )}
        <Button title={showAll ? '재료 접기' : '재료 전체 보기'} kind="sub" onPress={() => setShowAll(!showAll)} />
        {showAll &&
          recipe.ingredients.map((i, n) => (
            <Text key={n} style={[styles.body, size(17)]}>{amountLabel(i, factor)}</Text>
          ))}
      </ScrollView>
      <View style={styles.nav}>
        <Button title="이전" kind="sub" style={styles.navButton} disabled={index === 0} onPress={() => setIndex(index - 1)} />
        <Button
          title="다음"
          style={styles.navButton}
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
  notice: { fontSize: 15, lineHeight: 23, fontFamily: F.r, color: C.sub },
  content: { padding: 20, gap: 10 },
  rates: { flexDirection: 'row', gap: 6, paddingHorizontal: 12, paddingTop: 10 },
  rate: { flex: 1, minHeight: 40, borderRadius: 10, backgroundColor: C.soft, alignItems: 'center', justifyContent: 'center' },
  rateOn: { backgroundColor: C.acc },
  rateText: { fontSize: 15, fontFamily: F.sb, color: C.ink },
  rateTextOn: { color: C.onAcc },
  bar: { flexDirection: 'row', gap: 4 },
  seg: { flex: 1, height: 4, borderRadius: 2, backgroundColor: C.line },
  done: { backgroundColor: C.acc },
  count: { fontSize: 14, fontFamily: F.sb, color: C.sub },
  title: { fontFamily: F.b, color: C.ink },
  ingredient: { fontFamily: F.b, color: C.acc },
  body: { fontFamily: F.r, color: C.ink },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  nav: { flexDirection: 'row', gap: 12, padding: 12 },
  navButton: { flex: 1, minHeight: 68 },
});

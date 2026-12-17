import { useState } from 'react';
import { Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import Player from '../player/Player';
import { adjustStep } from '../db/recipes';
import type { Recipe } from '../shared/recipe';
import Button from './Button';
import { amountLabel, stepIngredients } from './format';

type Props = { recipe: Recipe; onChange: (recipe: Recipe) => void };

const NUDGES = [
  ['시작 -2초', 'startSec', -2],
  ['시작 +2초', 'startSec', 2],
  ['끝 -2초', 'endSec', -2],
  ['끝 +2초', 'endSec', 2],
] as const;

export default function CookView({ recipe, onChange }: Props) {
  const [index, setIndex] = useState(0);
  const [showAll, setShowAll] = useState(false);
  const [failed, setFailed] = useState(false);
  const step = recipe.steps[index];

  return (
    <View style={styles.screen}>
      {failed ? (
        <View style={styles.failed}>
          <Text style={styles.body}>이 영상은 앱 안에서 재생할 수 없어요.</Text>
          <Button
            title="유튜브에서 열기"
            kind="sub"
            onPress={() => Linking.openURL(`https://youtu.be/${recipe.videoId}?t=${step.startSec}`)}
          />
        </View>
      ) : (
        <Player videoId={recipe.videoId} startSec={step.startSec} endSec={step.endSec} onError={() => setFailed(true)} />
      )}
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.count}>{`${index + 1} / ${recipe.steps.length}`}</Text>
        {step.dish ? <Text style={styles.count}>{step.dish}</Text> : null}
        <Text style={styles.title}>{step.text}</Text>
        {stepIngredients(recipe, step).map((label, n) => (
          <Text key={n} style={styles.ingredient}>{label}</Text>
        ))}
        {(step.details ?? []).map((detail, n) => (
          <Text key={n} style={styles.body}>{`• ${detail}`}</Text>
        ))}
        {step.tip ? <Text style={styles.body}>{`팁: ${step.tip}`}</Text> : null}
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
        <Button title={showAll ? '재료 접기' : '재료 전체 보기'} kind="sub" onPress={() => setShowAll(!showAll)} />
        {showAll && recipe.ingredients.map((i, n) => <Text key={n} style={styles.body}>{amountLabel(i)}</Text>)}
      </ScrollView>
      <View style={styles.nav}>
        <Button title="이전" style={styles.navButton} disabled={index === 0} onPress={() => setIndex(index - 1)} />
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
  screen: { flex: 1, backgroundColor: '#fff' },
  failed: { padding: 16, gap: 12 },
  content: { padding: 16, gap: 8 },
  count: { fontSize: 16, color: '#868e96' },
  title: { fontSize: 28, fontWeight: '800', lineHeight: 38 },
  ingredient: { fontSize: 20, color: '#d9480f', fontWeight: '600' },
  body: { fontSize: 19, lineHeight: 28 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  nav: { flexDirection: 'row', gap: 12, padding: 12 },
  navButton: { flex: 1, minHeight: 68 },
});

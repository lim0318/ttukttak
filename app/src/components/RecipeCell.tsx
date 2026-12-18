import { channelLabel } from '../shared/channel';
import { StyleSheet, Text, View } from 'react-native';
import { Burst, Enter, FadeImage, Press } from './motion';
import Icon from './Icon';
import type { Recipe } from '../shared/recipe';
import { scoreText } from '../db/reviews';
import { starText } from './Reviews';
import { displayName } from '../shared/title';
import { C, F, FS, M, R, thumb } from '../theme';

type Props = { index?: number; favorite?: boolean; onFavorite?: () => void; recipe: Recipe; stars?: number; ready?: boolean; onPress: () => void; onLongPress: () => void };

export default function RecipeCell({ index = 0, favorite, onFavorite, recipe, stars, ready, onPress, onLongPress }: Props) {
  const name = displayName(recipe);
  return (
    <Enter style={styles.cell} delay={Math.min(index, 8) * M.step}>
    <Press accessibilityRole="button" accessibilityLabel={name} style={styles.press} onPress={onPress} onLongPress={onLongPress}>
      <View style={styles.card}>
        <FadeImage style={styles.photo} source={{ uri: thumb(recipe.videoId) }} />
        {ready && <Text style={styles.ready}>바로 가능</Text>}
        <View style={styles.shade}>
          <Text style={styles.name} numberOfLines={1}>{name}</Text>
          <Text style={styles.channel} numberOfLines={1} ellipsizeMode="tail">{channelLabel(recipe.channel)}</Text>
          {/* 별점이 없는 카드도 같은 높이가 되게 글자로 채운다. */}
          {stars ? <Text style={styles.stars}>{`${starText(Math.round(stars))} ${scoreText(stars)}`}</Text> : <Text style={styles.none}>후기 없음</Text>}
        </View>
      </View>
    </Press>
    {onFavorite && (
      <Press
        accessibilityRole="button"
        accessibilityLabel={favorite ? '관심 빼기' : '관심 넣기'}
        accessibilityState={{ selected: !!favorite }}
        scaleTo={0.85}
        hitSlop={8}
        style={styles.heart}
        onPress={onFavorite}
      >
        <Burst on={!!favorite} color={C.heart}>
          <Icon name="heart" size={18} weight={favorite ? 'fill' : 'regular'} color={favorite ? C.heart : '#ffffff'} />
        </Burst>
      </Press>
    )}
    </Enter>
  );
}

const styles = StyleSheet.create({
  cell: { width: '50%', aspectRatio: 5 / 6, padding: 3 },
  press: { flex: 1 },
  heart: { position: 'absolute', top: 9, right: 9, width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.4)' },
  card: { flex: 1, borderRadius: R.md, overflow: 'hidden', backgroundColor: C.band },
  photo: { width: '100%', height: '100%' },
  ready: { position: 'absolute', top: 8, left: 8, overflow: 'hidden', paddingHorizontal: 8, paddingVertical: 3, borderRadius: R.pill, backgroundColor: C.accent, fontSize: FS.micro, fontFamily: F.b, color: C.ink },
  shade: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 10, paddingVertical: 8, backgroundColor: 'rgba(0,0,0,0.55)' },
  none: { fontSize: FS.small, lineHeight: 16, fontFamily: F.r, color: 'rgba(255,255,255,0.6)' },
  name: { fontSize: FS.body, lineHeight: 18, fontFamily: F.b, color: C.onAcc },
  channel: { marginTop: 1, fontSize: FS.micro, lineHeight: 15, fontFamily: F.r, color: 'rgba(255,255,255,0.8)' },
  stars: { fontSize: FS.small, lineHeight: 16, fontFamily: F.sb, color: C.starOnDark },
});

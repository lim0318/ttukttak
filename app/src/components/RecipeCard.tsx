import { Image, Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';
import type { Recipe } from '../shared/recipe';
import { displayName } from '../shared/title';
import { C, F, thumb } from '../theme';

type Props = { recipe: Recipe; onPress: () => void; onLongPress: () => void; big?: boolean; style?: StyleProp<ViewStyle> };

export default function RecipeCard({ recipe, onPress, onLongPress, big, style }: Props) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} onLongPress={onLongPress} style={style}>
      <Image style={[styles.photo, big && styles.big]} source={{ uri: thumb(recipe.videoId) }} />
      <Text style={[styles.name, big && styles.bigName]} numberOfLines={2}>
        {displayName(recipe)}
      </Text>
      {big ? <Text style={styles.channel}>{recipe.channel}</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  photo: { width: '100%', aspectRatio: 16 / 9, borderRadius: 12, backgroundColor: C.soft },
  big: { borderRadius: 16 },
  name: { marginTop: 7, fontSize: 15, lineHeight: 20, fontFamily: F.sb, color: C.ink },
  bigName: { fontSize: 18, lineHeight: 24, fontFamily: F.b },
  channel: { fontSize: 13, fontFamily: F.r, color: C.sub },
});

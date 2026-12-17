import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import type { Recipe } from '../shared/recipe';
import { displayName } from '../shared/title';
import { C, F, thumb } from '../theme';

type Props = { recipe: Recipe; onPress: () => void; onLongPress: () => void };

export default function RecipeCell({ recipe, onPress, onLongPress }: Props) {
  const name = displayName(recipe);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={name} style={styles.cell} onPress={onPress} onLongPress={onLongPress}>
      <Image style={styles.photo} source={{ uri: thumb(recipe.videoId) }} />
      <View style={styles.shade}>
        <Text style={styles.name} numberOfLines={2}>{name}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  cell: { width: '33.333%', aspectRatio: 3 / 4, padding: 1 },
  photo: { width: '100%', height: '100%', backgroundColor: C.band },
  shade: { position: 'absolute', left: 1, right: 1, bottom: 1, paddingHorizontal: 7, paddingVertical: 6, backgroundColor: 'rgba(0,0,0,0.55)' },
  name: { fontSize: 12, lineHeight: 16, fontFamily: F.sb, color: C.onAcc },
});

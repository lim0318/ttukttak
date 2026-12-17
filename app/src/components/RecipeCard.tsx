import Ionicons from '@expo/vector-icons/Ionicons';
import { Image, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { cuisineOf } from '../shared/category';
import type { Recipe } from '../shared/recipe';
import { displayName } from '../shared/title';
import { C, F, thumb } from '../theme';

type Props = { recipe: Recipe; onPress: () => void; onLongPress: () => void; onAdd: () => void; style?: StyleProp<ViewStyle> };

export default function RecipeCard({ recipe, onPress, onLongPress, onAdd, style }: Props) {
  const cuisine = cuisineOf(recipe);
  const name = displayName(recipe);
  return (
    <View style={style}>
      <Pressable accessibilityRole="button" accessibilityLabel={name} onPress={onPress} onLongPress={onLongPress}>
        <Image style={styles.photo} source={{ uri: thumb(recipe.videoId) }} />
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={`${name} 장보기에 담기`} style={styles.add} onPress={onAdd}>
        <Ionicons name="bag-outline" size={17} color={C.ink} />
        <Text style={styles.addText}>담기</Text>
      </Pressable>
      <Pressable onPress={onPress} onLongPress={onLongPress}>
        <Text style={styles.name} numberOfLines={2}>{name}</Text>
        <Text style={styles.meta}>{`재료 ${recipe.ingredients.length}개, ${recipe.steps.length}단계`}</Text>
        {cuisine !== '기타' && <Text style={styles.tag}>{cuisine}</Text>}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  photo: { width: '100%', aspectRatio: 16 / 9, borderRadius: 8, backgroundColor: C.band },
  add: {
    marginTop: 8, height: 38, borderRadius: 8, borderWidth: 1, borderColor: C.line,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
  },
  addText: { fontSize: 14, fontFamily: F.sb, color: C.ink },
  name: { marginTop: 9, fontSize: 15, lineHeight: 21, fontFamily: F.r, color: C.ink },
  meta: { marginTop: 3, fontSize: 13, fontFamily: F.r, color: C.sub },
  tag: {
    alignSelf: 'flex-start', marginTop: 6, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 4,
    overflow: 'hidden', backgroundColor: C.band, fontSize: 12, fontFamily: F.sb, color: C.acc,
  },
});

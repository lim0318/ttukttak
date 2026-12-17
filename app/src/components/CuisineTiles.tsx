import Feather from '@expo/vector-icons/Feather';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { C, F, thumb } from '../theme';

type Tile = { name: string; videoId?: string };

// 나라별 바로가기. 그림은 그 나라에서 가장 최근에 저장한 요리다.
export default function CuisineTiles({ tiles, selected, onSelect }: { tiles: Tile[]; selected: string; onSelect: (name: string) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {tiles.map(({ name, videoId }) => (
        <Pressable
          key={name}
          accessibilityRole="button"
          accessibilityState={{ selected: name === selected }}
          style={styles.tile}
          onPress={() => onSelect(name)}
        >
          <View style={[styles.frame, name === selected && styles.on]}>
            {videoId ? (
              <Image style={styles.image} source={{ uri: thumb(videoId) }} />
            ) : (
              <Feather name="grid" size={24} color={C.acc} />
            )}
          </View>
          <Text style={[styles.label, name === selected && styles.onLabel]}>{name}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { paddingHorizontal: 16, paddingVertical: 16, gap: 10 },
  tile: { width: 66, alignItems: 'center', gap: 7 },
  frame: {
    width: 60, height: 60, borderRadius: 20, overflow: 'hidden', backgroundColor: C.band,
    alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'transparent',
  },
  on: { borderColor: C.acc },
  image: { width: '100%', height: '100%' },
  label: { fontSize: 13, fontFamily: F.r, color: C.ink },
  onLabel: { fontFamily: F.b, color: C.acc },
});

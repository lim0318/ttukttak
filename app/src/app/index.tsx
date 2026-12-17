import * as Clipboard from 'expo-clipboard';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { FlatList, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Button from '../components/Button';
import { listRecipes } from '../db/recipes';
import { routeForShare } from '../flow/share';
import type { Recipe } from '../shared/recipe';

export default function Home() {
  const db = useSQLiteContext();
  const router = useRouter();
  const { error } = useLocalSearchParams<{ error?: string }>();
  const [recipes, setRecipes] = useState<Recipe[]>([]);

  useFocusEffect(
    useCallback(() => {
      listRecipes(db).then(setRecipes);
    }, [db]),
  );

  const paste = async () => router.push(routeForShare(await Clipboard.getStringAsync()));

  return (
    <SafeAreaView style={styles.screen} edges={['bottom']}>
      {error === 'not_youtube' && <Text style={styles.error}>유튜브 링크가 아니에요.</Text>}
      <FlatList
        data={recipes}
        keyExtractor={r => r.videoId}
        ListEmptyComponent={<Text style={styles.empty}>유튜브에서 요리 영상을 공유하거나, 링크를 복사해 붙여넣어 보세요.</Text>}
        renderItem={({ item }) => (
          <Pressable style={styles.item} onPress={() => router.push(`/recipe/${item.videoId}`)}>
            <Image style={styles.thumb} source={{ uri: `https://i.ytimg.com/vi/${item.videoId}/hqdefault.jpg` }} />
            <View style={styles.text}>
              <Text style={styles.title} numberOfLines={2}>{item.title}</Text>
              <Text style={styles.channel}>{item.channel}</Text>
            </View>
          </Pressable>
        )}
      />
      <Button title="링크 붙여넣기" onPress={paste} style={styles.paste} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#fff' },
  error: { padding: 12, color: '#c92a2a', fontSize: 16 },
  empty: { padding: 32, fontSize: 17, color: '#868e96', textAlign: 'center', lineHeight: 26 },
  item: { flexDirection: 'row', padding: 12, gap: 12 },
  thumb: { width: 120, height: 90, borderRadius: 8, backgroundColor: '#f1f3f5' },
  text: { flex: 1, gap: 4 },
  title: { fontSize: 17, fontWeight: '700' },
  channel: { color: '#868e96' },
  paste: { margin: 12, minHeight: 56 },
});

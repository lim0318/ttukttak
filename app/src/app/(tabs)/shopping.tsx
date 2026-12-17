import Feather from '@expo/vector-icons/Feather';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Button from '../../components/Button';
import { addManual, clearChecked, listShopping, setChecked, setPantry, type ShoppingLine } from '../../db/shopping';
import { coupangSearchUrl } from '../../shared/coupang';
import { C, F } from '../../theme';

export default function Shopping() {
  const db = useSQLiteContext();
  const [lines, setLines] = useState<ShoppingLine[]>([]);
  const [name, setName] = useState('');

  const reload = useCallback(() => {
    listShopping(db).then(setLines);
  }, [db]);
  useFocusEffect(reload);

  const add = async () => {
    await addManual(db, name);
    setName('');
    reload();
  };

  const pantry = (line: ShoppingLine) =>
    Alert.alert(line.name, '집에 늘 있는 재료로 해 두면 다음부터 체크된 채로 담겨요.', [
      { text: '닫기', style: 'cancel' },
      {
        text: '늘 사야 해요',
        onPress: () => setPantry(db, line.name, false).then(() => setChecked(db, line.ids, false)).then(reload),
      },
      {
        text: '집에 있어요',
        onPress: () => setPantry(db, line.name, true).then(() => setChecked(db, line.ids, true)).then(reload),
      },
    ]);

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.top}>
          <Text style={styles.title}>장보기</Text>
          {lines.some(l => l.checked) && (
            <Pressable accessibilityRole="button" hitSlop={10} onPress={() => clearChecked(db).then(reload)}>
              <Text style={styles.clear}>산 것 지우기</Text>
            </Pressable>
          )}
        </View>
        {lines.length === 0 && <Text style={styles.empty}>레시피에서 '장보기에 담기'를 누르면 여기에 모여요.</Text>}
        {lines.map(line => (
          <View key={`${line.name}-${line.checked}`} style={[styles.row, line.checked && styles.done]}>
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: line.checked }}
              accessibilityLabel={line.name}
              style={styles.main}
              onPress={() => setChecked(db, line.ids, !line.checked).then(reload)}
              onLongPress={() => pantry(line)}
            >
              <Feather name={line.checked ? 'check-square' : 'square'} size={21} color={line.checked ? C.acc : C.sub} />
              <View style={styles.flex}>
                <Text style={styles.name}>
                  {line.name} <Text style={styles.amount}>{line.amount}</Text>
                </Text>
                {line.dishes.length > 0 && <Text style={styles.dishes}>{line.dishes.join(', ')}</Text>}
              </View>
            </Pressable>
            <Pressable
              accessibilityRole="link"
              accessibilityLabel={`${line.name} 쿠팡에서 보기`}
              style={styles.shop}
              onPress={() => Linking.openURL(coupangSearchUrl(line.name))}
            >
              <Text style={styles.shopText}>쿠팡에서 보기</Text>
            </Pressable>
          </View>
        ))}
        <View style={styles.addRow}>
          <TextInput
            style={styles.input}
            placeholder="직접 추가"
            placeholderTextColor={C.sub}
            value={name}
            onChangeText={setName}
            onSubmitEditing={add}
          />
          <Button title="추가" kind="sub" onPress={add} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  content: { padding: 20, paddingTop: 12 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  title: { fontSize: 26, fontFamily: F.b, color: C.ink },
  clear: { fontSize: 14, fontFamily: F.r, color: C.sub },
  empty: { paddingVertical: 32, fontSize: 16, lineHeight: 26, fontFamily: F.r, color: C.sub, textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: C.line },
  done: { opacity: 0.45 },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  flex: { flex: 1 },
  name: { fontSize: 17, fontFamily: F.b, color: C.ink },
  amount: { fontFamily: F.r },
  dishes: { fontSize: 12, fontFamily: F.r, color: C.sub },
  shop: { paddingHorizontal: 11, paddingVertical: 9, borderRadius: 10, backgroundColor: C.soft },
  shopText: { fontSize: 13, fontFamily: F.sb, color: C.ink },
  addRow: { flexDirection: 'row', gap: 8, marginTop: 18 },
  input: { flex: 1, paddingHorizontal: 14, borderRadius: 12, backgroundColor: C.soft, fontSize: 15, fontFamily: F.r, color: C.ink },
});

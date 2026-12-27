import { useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Button from '../components/Button';
import { getSettings, setSetting, type Settings } from '../db/meta';
import { getProfile, publishProfile } from '../flow/profile';
import { flushRatings } from '../flow/ratingSync';
import { C, F, FS, S, field } from '../theme';

const GENDERS = [['female', '여성'], ['male', '남성'], ['', '선택 안 함']] as const;

/** 적는 대로 숫자만 남기고 "1998 . 03 . 18" 모양으로 만든다. */
export function birthDigits(text: string): string {
  const d = text.replace(/\D/g, '').slice(0, 8);
  return [d.slice(0, 4), d.slice(4, 6), d.slice(6)].filter(Boolean).join(' . ');
}

/** "1998-03-18". 비웠으면 '', 덜 적었거나 없는 날짜면 null 이다. */
export function birthValue(shown: string): string | null {
  if (!shown) return '';
  const value = shown.replace(/ \. /g, '-');
  const time = Date.parse(value);
  const real = /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(time) && new Date(time).toISOString().startsWith(value);
  return real && value >= '1900' && time <= Date.now() ? value : null;
}

const under14 = (birth: string) => {
  const limit = new Date();
  limit.setFullYear(limit.getFullYear() - 14);
  return new Date(birth) > limit;
};

export default function ProfileEdit() {
  const db = useSQLiteContext();
  const router = useRouter();
  const [name, setName] = useState('');
  const [gender, setGender] = useState<Settings['gender']>('');
  const [birth, setBirth] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    getSettings(db).then(s => {
      setName(s.name);
      setGender(s.gender);
      setBirth(birthDigits(s.birth ?? ''));
    });
  }, [db]);

  const save = async () => {
    const value = birthValue(birth);
    if (value === null) return setError('생년월일을 8자리로 적어 주세요. 예: 19980318');
    if (value && under14(value)) return setError('만 14세 미만은 생년월일을 저장할 수 없어요.');
    const next = name.trim();
    await setSetting(db, 'name', next);
    await setSetting(db, 'gender', gender);
    await setSetting(db, 'birth', value);
    await setSetting(db, 'profileDirty', true);
    publishProfile({ name: next, photo: getProfile().photo });
    void flushRatings(db);
    router.back();
  };

  return (
    <SafeAreaView style={styles.screen} edges={['bottom']}>
      <KeyboardAvoidingView style={styles.screen} behavior="padding">
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.label}>닉네임</Text>
          <TextInput style={styles.input} value={name} onChangeText={setName} maxLength={20} placeholder="닉네임" placeholderTextColor={C.sub} accessibilityLabel="닉네임" />
          <Text style={styles.help}>후기에 보여요</Text>
          <Text style={styles.label}>성별 (선택)</Text>
          <View style={styles.row}>
            {GENDERS.map(([value, label]) => (
              <Button key={label} title={label} kind={gender === value ? 'main' : 'sub'} style={styles.flex} onPress={() => setGender(value)} />
            ))}
          </View>
          <Text style={styles.label}>생년월일 (선택)</Text>
          <TextInput
            style={styles.input}
            value={birth}
            onChangeText={t => { setBirth(birthDigits(t)); setError(''); }}
            keyboardType="number-pad"
            placeholder="1998 . 03 . 18"
            placeholderTextColor={C.sub}
            accessibilityLabel="생년월일"
          />
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <Text style={styles.help}>성별과 생년월일은 다른 사람에게 보이지 않고, 이용자 분석에만 써요.</Text>
          <Text style={styles.link} accessibilityRole="link" onPress={() => router.push('/privacy')}>개인정보 처리방침</Text>
        </ScrollView>
        <View style={styles.foot}>
          <Button title="저장" size="xl" onPress={save} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.page },
  content: { paddingHorizontal: S.page, paddingTop: 8, paddingBottom: 16, gap: 8 },
  label: { marginTop: 12, fontSize: FS.body, fontFamily: F.b, color: C.ink },
  input: { padding: 14, ...field, fontSize: FS.body, fontFamily: F.r, color: C.ink },
  help: { fontSize: FS.small, lineHeight: 20, fontFamily: F.r, color: C.sub },
  link: { fontSize: FS.small, fontFamily: F.r, color: C.sub, textDecorationLine: 'underline' },
  error: { fontSize: FS.small, fontFamily: F.b, color: C.danger },
  row: { flexDirection: 'row', gap: 8 },
  flex: { flex: 1 },
  foot: { paddingHorizontal: S.page, paddingVertical: 8 },
});

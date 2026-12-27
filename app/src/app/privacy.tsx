import { ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PRIVACY } from '../shared/privacy';
import { C, F, FS, S } from '../theme';

export default function Privacy() {
  return (
    <SafeAreaView style={styles.screen} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.date}>{`시행일 ${PRIVACY.date}`}</Text>
        {PRIVACY.sections.map(([title, body]) => (
          <Text key={title} style={styles.body}>
            <Text style={styles.title}>{`${title}\n`}</Text>
            {body}
          </Text>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.page },
  content: { paddingHorizontal: S.page, paddingTop: 8, paddingBottom: 32, gap: 20 },
  date: { fontSize: FS.small, fontFamily: F.r, color: C.sub },
  title: { fontSize: FS.lead, fontFamily: F.b, color: C.ink },
  body: { fontSize: FS.body, lineHeight: 24, fontFamily: F.r, color: C.ink },
});

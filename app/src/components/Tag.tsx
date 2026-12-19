import { StyleSheet, Text } from 'react-native';
import { C, F, FS, R } from '../theme';

// 작은 상태 표시(확인 전, 신고 2). 운영 화면에서 쓴다.
export default function Tag({ label, tone = 'plain' }: { label: string; tone?: 'plain' | 'warn' | 'good' }) {
  return <Text style={[styles.tag, tone === 'warn' && styles.warn, tone === 'good' && styles.good]}>{label}</Text>;
}

const styles = StyleSheet.create({
  tag: { paddingVertical: 2, paddingHorizontal: 8, borderRadius: R.pill, overflow: 'hidden', backgroundColor: C.band, fontSize: FS.micro, fontFamily: F.b, color: C.ink },
  warn: { backgroundColor: C.dangerSoft, color: C.danger },
  good: { backgroundColor: C.verifiedSoft, color: C.verified },
});

import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Button from './Button';
import Chip from './Chip';
import { C, F, FS } from '../theme';

export const REPORT_REASONS = ['재료가 달라요', '분량이 달라요', '순서·시간이 달라요', '요리 영상이 아니에요', '기타'] as const;

type Props = {
  visible: boolean;
  bottomInset: number;
  onClose: () => void;
  /** 고른 이유와 적은 설명을 합쳐 보낸다. 보냈으면 true 를 돌려줘야 닫힌다. */
  onSend: (reason: string) => Promise<boolean>;
};

// 아래에서 올라오는 "이상해요" 창
export default function ReportSheet({ visible, bottomInset, onClose, onSend }: Props) {
  const [reason, setReason] = useState<string>(REPORT_REASONS[0]);
  const [detail, setDetail] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'failed'>('idle');

  const send = async () => {
    setState('sending');
    const text = detail.trim() ? `${reason}: ${detail.trim()}` : reason;
    if (await onSend(text)) {
      setState('idle');
      setDetail('');
      onClose();
    } else setState('failed');
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable accessibilityLabel="닫기" style={styles.backdrop} onPress={onClose} />
      <View style={[styles.sheet, { paddingBottom: bottomInset + 24 }]}>
        <View style={styles.grip} />
        <Text style={styles.title}>무엇이 이상한가요?</Text>
        <Text style={styles.sub}>알려 주시면 확인해서 고칠게요.</Text>
        <View style={styles.options}>
          {REPORT_REASONS.map(r => (
            <Chip key={r} label={r} on={r === reason} onPress={() => setReason(r)} />
          ))}
        </View>
        <TextInput
          style={styles.input}
          placeholder="자세히 적어 주세요 (선택)"
          placeholderTextColor={C.sub}
          value={detail}
          onChangeText={setDetail}
          maxLength={150}
          multiline
        />
        {state === 'failed' && <Text style={styles.error}>보내지 못했어요. 잠시 후 다시 해 주세요.</Text>}
        <Button title="보내기" onPress={send} disabled={state === 'sending'} style={styles.send} />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: { padding: 16, paddingTop: 10, borderTopLeftRadius: 22, borderTopRightRadius: 22, backgroundColor: C.bg },
  grip: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, marginBottom: 12, backgroundColor: '#d4d4d8' },
  title: { fontSize: FS.large, fontFamily: F.b, color: C.ink },
  sub: { marginTop: 4, fontSize: FS.body, fontFamily: F.r, color: C.sub },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  input: { minHeight: 64, marginTop: 14, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: C.line, fontSize: FS.body, fontFamily: F.r, color: C.ink, textAlignVertical: 'top' },
  error: { marginTop: 8, fontSize: FS.body, fontFamily: F.r, color: C.danger },
  send: { marginTop: 14 },
});

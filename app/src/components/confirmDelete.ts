import { Alert } from 'react-native';

export const confirmDelete = (title: string, remove: () => void) =>
  Alert.alert('레시피 삭제', `"${title}" 레시피를 지울까요?`, [
    { text: '취소', style: 'cancel' },
    { text: '삭제', style: 'destructive', onPress: remove },
  ]);

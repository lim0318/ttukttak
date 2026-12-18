import { Alert } from 'react-native';

export const confirmDelete = (title: string, remove: () => void, edited = false) =>
  Alert.alert('레시피 삭제', `"${title}" 레시피를 지울까요?${edited ? '\n수정한 내용도 함께 지워져요.' : ''}`, [
    { text: '취소', style: 'cancel' },
    { text: '삭제', style: 'destructive', onPress: remove },
  ]);

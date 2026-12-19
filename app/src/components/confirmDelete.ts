import { showConfirm } from './dialogs';

export const confirmDelete = (title: string, remove: () => void, edited = false) =>
  showConfirm({
    icon: 'trash',
    title: '레시피 삭제',
    message: `"${title}" 레시피를 지울까요?${edited ? '\n수정한 내용도 함께 지워져요.' : ''}`,
    confirmLabel: '삭제',
    danger: true,
    onConfirm: remove,
  });

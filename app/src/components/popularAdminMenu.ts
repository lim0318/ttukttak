import { adminRemove } from '../api/admin';
import type { PopularItem } from '../api/community';
import { eulOf } from '../shared/josa';
import { thumb } from '../theme';
import { showConfirm, showMenu, showSnack } from './dialogs';

/** 운영자가 인기 요리 카드를 길게 눌렀을 때. 서버에서 지우고, 지워지면 removed 를 부른다. 내 폰에 담은 레시피는 그대로다. */
export function popularAdminMenu(item: PopularItem, removed: (videoId: string) => void) {
  showMenu({
    title: item.title,
    subtitle: item.channel,
    photo: thumb(item.videoId),
    items: [
      {
        label: '서버에서 삭제',
        icon: 'trash',
        danger: true,
        onPress: () =>
          showConfirm({
            title: `"${item.title}"${eulOf(item.title)} 서버에서 삭제할까요?`,
            message: '모든 사람의 인기 요리에서 사라져요. 되돌릴 수 없어요.',
            confirmLabel: '삭제',
            danger: true,
            onConfirm: async () => {
              if (!(await adminRemove(item.videoId))) return showSnack('삭제하지 못했어요. 인터넷을 확인해 주세요.');
              removed(item.videoId);
              showSnack('서버에서 삭제했어요');
            },
          }),
      },
    ],
  });
}

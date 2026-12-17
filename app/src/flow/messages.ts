const MESSAGES: Record<string, string> = {
  offline: '인터넷 연결을 확인해 주세요.',
  timeout: '시간이 너무 오래 걸려요. 잠시 후 다시 시도해 주세요.',
  quota: '오늘 가져올 수 있는 횟수를 다 썼어요.',
  not_public: '비공개이거나 볼 수 없는 영상이에요.',
  no_embed: '올린 사람이 다른 앱에서 재생하지 못하게 해 둔 영상이라 가져올 수 없어요.',
  not_cooking: '요리 영상이 아닌 것 같아요.',
  unauthorized: '앱을 확인하지 못했어요. 앱을 새로 설치해 주세요.',
  busy: '지금은 사람이 많아요. 잠시 후 다시 시도해 주세요.',
};

export const errorMessage = (code?: string) => MESSAGES[code ?? ''] ?? '레시피를 가져오지 못했어요.';

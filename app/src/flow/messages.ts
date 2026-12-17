const MESSAGES: Record<string, string> = {
  offline: '인터넷 연결을 확인해 주세요.',
  timeout: '분석이 너무 오래 걸려요. 잠시 후 다시 시도해 주세요.',
  quota: '오늘 쓸 수 있는 분석 횟수를 다 썼어요.',
  not_public: '비공개이거나 볼 수 없는 영상이에요.',
  not_cooking: '요리 영상이 아닌 것 같아요.',
  unauthorized: '앱 확인(App Check)에 실패했어요.',
  busy: 'AI 서버가 붐벼요. 잠시 후 다시 시도해 주세요.',
};

export const errorMessage = (code?: string) => MESSAGES[code ?? ''] ?? '분석에 실패했어요.';

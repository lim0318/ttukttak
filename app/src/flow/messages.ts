const MESSAGES: Record<string, string> = {
  offline: '인터넷 연결을 확인해 주세요.',
  timeout: '시간이 너무 오래 걸려요.\n잠시 후 다시 해 주세요.',
  quota: '오늘 가져올 수 있는 횟수를 다 썼어요.',
  not_public: '비공개이거나 볼 수 없는 영상이에요.',
  not_cooking: '요리 영상이 아닌 것 같아요.',
  unauthorized: '앱을 확인하지 못했어요.\n앱을 새로 설치해 주세요.',
  busy: '지금은 사람이 많아요.\n잠시 후 다시 해 주세요.',
  too_long: '30분이 넘는 영상은 가져올 수 없어요.',
  daily_limit: '오늘은 새 요리를 3개까지 가져올 수 있어요.\n내일 다시 해 주세요.',
  attempt_limit: '오늘 시도를 너무 많이 했어요.\n내일 다시 해 주세요.',
  video_failed_today: '이 영상은 오늘 가져오지 못했어요.\n내일 다시 해 주세요.',
  search_limit: '유튜브 앱에서 영상을 공유하면\n바로 가져올 수 있어요.',
  search_failed: '잠시 후 다시 해 주세요.',
  budget: '지금은 새 요리를 가져올 수 없어요.\n이미 있는 요리는 볼 수 있어요.',
};

// 홈의 알림 카드에 쓰는 짧은 말. 자세한 말은 errorMessage 로 안내 화면에서 보여 준다.
const SHORT: Record<string, string> = {
  offline: '인터넷 연결을 확인해 주세요',
  timeout: '잠시 후 다시 해 주세요',
  quota: '오늘 횟수를 다 썼어요',
  not_public: '볼 수 없는 영상이에요',
  not_cooking: '요리 영상이 아닌 것 같아요',
  unauthorized: '앱을 새로 설치해 주세요',
  busy: '잠시 후 다시 해 주세요',
  too_long: '30분이 넘는 영상이에요',
  daily_limit: '오늘은 새 요리 3개까지예요',
  attempt_limit: '오늘 시도를 너무 많이 했어요',
  video_failed_today: '내일 다시 해 주세요',
  budget: '지금은 새 요리를 받을 수 없어요',
};
export const shortErrorMessage = (code?: string) => SHORT[code ?? ''] ?? '잠시 후 다시 해 주세요';

// 다시 눌러도 같은 결과인 것들(오늘 횟수, 영상 자체의 문제, 앱 확인 실패).
const FINAL = new Set(['daily_limit', 'attempt_limit', 'video_failed_today', 'quota', 'budget', 'not_cooking', 'not_public', 'too_long', 'unauthorized']);
export const canRetry = (code?: string) => !FINAL.has(code ?? '');

export const errorMessage = (code?: string) => MESSAGES[code ?? ''] ?? '레시피를 가져오지 못했어요.';

/** 채널 정보를 못 가져온 영상(비공개 등)에 채널 이름 자리에 보여 주는 글 */
export const NO_CHANNEL = '채널 정보 없음';

export const channelLabel = (channel: string | undefined): string => channel || NO_CHANNEL;

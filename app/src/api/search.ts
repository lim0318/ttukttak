import { toApiError } from './analyze';
import { callReport, callSearch, type SearchItem } from './call';

export type { SearchItem };

type SearchDeps = { call: typeof callSearch };

/** 유튜브 검색 결과. 실패하면 화면에 보여줄 이유 코드를 돌려준다. */
export async function searchYoutube(
  query: string,
  deps: SearchDeps = { call: callSearch },
): Promise<{ items: SearchItem[]; left?: number } | { code: string }> {
  try {
    const r = await deps.call(query);
    if (r.ok) return { items: r.items, left: r.left };
    if (r.code === 'unauthenticated') return { code: 'unauthorized' };
    return { code: r.code === 'search_quota' || r.code === 'search_limit' ? 'search_limit' : 'search_failed' };
  } catch (e) {
    const code = toApiError(e).code;
    return { code: code === 'analysis_failed' ? 'search_failed' : code };
  }
}

/** 신고를 보낸다. 성공이거나 이미 보냈으면 true. */
export async function sendReport(
  videoId: string,
  reason: string,
  deps: { call: typeof callReport } = { call: callReport },
): Promise<boolean> {
  try {
    const r = await deps.call(videoId, reason);
    // 서버에 없는 영상은 신고할 곳이 없다. 이미 보낸 신고는 다시 받지 않지만 사용자에게는 같은 결과다.
    return r.ok || r.code === 'too_many' || r.code === 'unknown_video';
  } catch {
    return false;
  }
}

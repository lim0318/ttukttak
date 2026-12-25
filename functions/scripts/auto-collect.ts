// 무료 Gemini API 로 영상을 분석해 서버에 넣는다. 사용: 저장소의 자동분석.bat
// 엑셀 목록(gemini-batches/lengths.json)을 먼저 하고, 다 하면 아래 검색어로 더 찾는다.
import { execSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { cert, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { firestoreStore } from '../src/adapters/firestore';
import { geminiRest } from '../src/adapters/gemini';
import { oembedFetch } from '../src/adapters/oembed';
import { parseIsoDuration, youtubeChannelImage } from '../src/adapters/youtube';
import { config } from '../src/config';
import { emptyState, runAuto, type AutoState, type Meta, type Stop } from './auto-lib';

const QUERIES = [
  '김치찌개', '된장찌개', '순두부찌개', '국 끓이기', '전골', '갈비찜', '닭볶음탕', '제육볶음', '불고기', '생선조림', '두부조림', '계란말이', '밑반찬', '나물무침', '장아찌', '김치 담그기',
  '볶음밥', '덮밥', '비빔밥', '김밥', '죽', '파스타', '국수', '비빔국수', '칼국수', '떡볶이', '라면 요리', '우동', '돈까스', '카레', '마파두부', '짜장 짬뽕', '일식 요리', '스테이크', '샌드위치', '샐러드', '다이어트 요리',
  '에어프라이어', '전자레인지 요리', '원팬 요리', '자취 요리', '도시락 반찬', '아이 반찬', '간식 만들기', '노오븐 디저트', '홈베이킹', '케이크', '쿠키', '빵 만들기', '수제 음료', '술안주', '닭가슴살 요리', '두부 요리', '계란 요리', '감자 요리', '버섯 요리', '삼겹살 요리', '새우 요리',
];
const PROJECT = 'ttukttak-recipe-nrqhz';
const downloads = join(homedir(), 'Downloads');
const batches = join(downloads, 'gemini-batches');
const stateFile = join(batches, 'auto.json');

const stopIf = (bad: unknown, message: string) => {
  if (!bad) return;
  console.error(message);
  process.exit(1);
};

const keyFile = join(downloads, 'gemini-free-key.txt');
stopIf(!existsSync(keyFile), '다운로드 폴더에 gemini-free-key.txt 가 없어요.\n결제를 연결하지 않은 프로젝트의 Gemini 키를 만들어 이 파일에 붙여넣어 주세요.');
// 메모장이 붙이는 앞쪽 표시는 trim 이 지운다.
const geminiKey = readFileSync(keyFile, 'utf8').trim();
const account = readdirSync(downloads).find(f => /^ttukttak-recipe-nrqhz-firebase-adminsdk-.*\.json$/.test(f));
stopIf(!account, '다운로드 폴더에 서비스 계정 키가 없어요.');
initializeApp({ credential: cert(join(downloads, account!)) });

// 검색과 길이 확인에는 앱 서버의 유튜브 키를 내 firebase 로그인으로 읽어 온다. 화면에 찍지 않는다.
const youtubeKey = execSync(`firebase functions:secrets:access YOUTUBE_API_KEY --project ${PROJECT}`, { encoding: 'utf8' }).trim();

async function youtube<T>(path: string, params: Record<string, string>): Promise<T> {
  const res = await fetch(`https://www.googleapis.com/youtube/v3/${path}?${new URLSearchParams({ ...params, key: youtubeKey })}`, { signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error(`유튜브 ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return (await res.json()) as T;
}
type Found = { items?: { id?: { videoId?: string } }[] };
type Videos = { items?: { id: string; contentDetails?: { duration?: string }; statistics?: { viewCount?: string }; status?: { embeddable?: boolean; privacyStatus?: string } }[] };

const search = async (query: string) => {
  const r = await youtube<Found>('search', { part: 'id', type: 'video', maxResults: '50', videoEmbeddable: 'true', regionCode: 'KR', relevanceLanguage: 'ko', q: `${query} 레시피` });
  return (r.items ?? []).flatMap(i => i.id?.videoId ?? []);
};
const meta = async (ids: string[]): Promise<Record<string, Meta>> => {
  const r = await youtube<Videos>('videos', { part: 'contentDetails,statistics,status', id: ids.join(',') });
  return Object.fromEntries(
    (r.items ?? []).map(v => [v.id, { duration: parseIsoDuration(v.contentDetails?.duration ?? '') ?? 0, views: Number(v.statistics?.viewCount ?? 0), playable: v.status?.privacyStatus === 'public' && v.status.embeddable !== false }]),
  );
};

const state: AutoState = existsSync(stateFile) ? JSON.parse(readFileSync(stateFile, 'utf8')) : emptyState();
const first = Object.keys(JSON.parse(readFileSync(join(batches, 'lengths.json'), 'utf8')) as Record<string, number>);
const limit = Number(process.argv[2]) > 0 ? Number(process.argv[2]) : Number.POSITIVE_INFINITY;

const WHY: Record<Stop, string> = {
  limit: '정한 개수만큼 넣었어요.',
  day_hours: '오늘 영상 시간 한도를 채웠어요. 내일 다시 실행해 주세요.',
  quota: '오늘 무료 요청 한도를 다 쓴 것 같아요. 내일 다시 실행해 주세요.',
  errors: '연달아 실패해서 멈췄어요. 위의 오류를 확인해 주세요.',
  no_more: '오늘 검색할 만큼 다 했어요.',
};

runAuto(
  {
    store: firestoreStore(getFirestore()),
    now: Date.now,
    sleep: ms => new Promise(r => setTimeout(r, ms)),
    search,
    meta,
    oembed: oembedFetch(),
    image: youtubeChannelImage(youtubeKey),
    gemini: geminiRest({ apiKey: geminiKey, model: config.model }),
    save: s => writeFileSync(stateFile, JSON.stringify(s)),
    log: line => console.log(line),
  },
  state,
  { first, queries: QUERIES, limit },
).then(
  r => console.log(`\n이번에 ${r.saved}개 넣었어요. ${WHY[r.stop]}`),
  e => {
    console.error(String(e).slice(0, 400));
    process.exit(1);
  },
);

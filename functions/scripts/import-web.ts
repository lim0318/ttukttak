// Gemini 데스크톱의 답을 PC 에서 바로 서버에 넣는다. 사용: 저장소의 레시피넣기.bat (시험: npx tsx scripts/import-web.ts --dry)
// 검사와 저장은 앱의 '레시피 넣기'와 같은 adminImport 를 쓴다. 127.0.0.1 에서만 열린다.
import { exec } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { cert, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { firestoreStore } from '../src/adapters/firestore';
import { oembedFetch } from '../src/adapters/oembed';
import { adminImport, pickJsons } from '../src/admin';
import { IMPORT_PROMPT } from '../src/importPrompt';
import { MemoryStore, type Store } from '../src/store';

const dry = process.argv.includes('--dry');
// 시험 모드는 다른 문을 써서, 켜진 채 남아도 진짜 페이지로 착각하지 않게 한다.
const PORT = dry ? 8788 : 8787;
const SIZE = 10;
const downloads = join(homedir(), 'Downloads');
const batches = join(downloads, 'gemini-batches');
const progressFile = join(batches, dry ? 'progress-dry.json' : 'progress.json');

function openStore(): Store {
  if (dry) return new MemoryStore();
  const name = readdirSync(downloads).find(f => /^ttukttak-recipe-nrqhz-firebase-adminsdk-.*\.json$/.test(f));
  if (!name) {
    console.error('서비스 계정 키가 다운로드 폴더에 없어요.\nFirebase 콘솔 > 프로젝트 설정 > 서비스 계정 > 새 비공개 키 생성 으로 받아 주세요.');
    process.exit(1);
  }
  initializeApp({ credential: cert(join(downloads, name)) });
  return firestoreStore(getFirestore());
}

// 링크 목록은 만들어 둔 묶음 파일에서 읽는다.
const files = [join(downloads, 'gemini-test-10.txt'), ...readdirSync(batches).filter(f => f.endsWith('.txt')).sort().map(f => join(batches, f))];
const ids = [...new Set(files.filter(f => existsSync(f)).flatMap(f => [...readFileSync(f, 'utf8').matchAll(/^https:\/\/www\.youtube\.com\/watch\?v=([\w-]{11})\s*$/gm)].map(m => m[1])))];
const lengths: Record<string, number> = JSON.parse(readFileSync(join(batches, 'lengths.json'), 'utf8'));

type Progress = { done: Record<string, string>; failed: Record<string, number> };
const progress: Progress = existsSync(progressFile) ? JSON.parse(readFileSync(progressFile, 'utf8')) : { done: {}, failed: {} };

// 아직 안 넣은 것에서 고른다. 실패한 적 있는 영상은 뒤로 보낸다.
const nextIds = () => ids.filter(id => !progress.done[id]).sort((a, b) => (progress.failed[a] ?? 0) - (progress.failed[b] ?? 0)).slice(0, SIZE);

const promptFor = (list: string[]) => `아래 영상 ${list.length}개를 하나도 빠뜨리지 말고 각각 따로 분석한다. 영상마다 JSON 하나씩 만들고, 전부를 코드 블록 단 하나 안에 이어서 낸다. 코드 블록을 영상마다 나누지 않는다.
각 JSON 맨 앞에 "videoId": "영상 주소의 v= 뒤 11글자" 를 넣는다.
영상을 실제로 보지 못했으면 제목이나 상식으로 지어내지 말고 {"videoId": "...", "error": "영상을 못 봄"} 만 낸다.

영상 목록:
${list.map(id => `https://www.youtube.com/watch?v=${id}`).join('\n')}

${IMPORT_PROMPT.replace('설명 글 없이 아래 모양의 JSON 하나만, 코드 블록 하나로 낸다.', '설명 글 없이 영상마다 아래 모양의 JSON 하나씩.')}
`;

const state = () => {
  const list = nextIds();
  return { dry, total: ids.length, done: Object.keys(progress.done).length, count: list.length, prompt: promptFor(list) };
};

const seconds = (v: unknown) => (typeof v === 'string' ? v.split(':').reduce((a, b) => a * 60 + Number(b), 0) : Number.NaN);

type Row = { videoId: string; ok: boolean; label: string };
const LABEL: Record<string, string> = { ok: '넣었어요', exists: '이미 서버에 있어요', invalid: '모양이 맞지 않아요', not_cooking: '요리 영상이 아니래요', not_public: '볼 수 없는 영상이에요', error: '유튜브 정보를 못 받았어요' };

async function importText(store: Store, text: string): Promise<Row[]> {
  const rows: Row[] = [];
  const good: unknown[] = [];
  const fail = (videoId: string, label: string) => {
    if (videoId) progress.failed[videoId] = (progress.failed[videoId] ?? 0) + 1;
    rows.push({ videoId, ok: false, label });
  };
  for (const raw of pickJsons(text)) {
    const r = raw as { videoId?: unknown; duration?: unknown; error?: unknown } | undefined;
    const id = typeof r?.videoId === 'string' ? r.videoId.trim() : '';
    if (!r || !id) fail(id, 'JSON을 읽지 못했거나 videoId가 없어요');
    else if (!ids.includes(id)) fail('', `${id}: 목록에 없는 영상이라 안 넣었어요`);
    else if (r.error) fail(id, 'Gemini가 영상을 못 봤어요');
    // 길이가 실제와 다르면 영상을 안 보고 지어낸 것일 수 있다.
    else if (lengths[id] && !(Math.abs(seconds(r.duration) - lengths[id]) <= 5)) fail(id, `영상 길이가 실제와 달라 안 넣었어요 (답 ${String(r.duration)})`);
    else good.push(raw);
  }
  if (good.length) {
    for (const x of await adminImport(store, { oembed: oembedFetch(), now: Date.now() }, JSON.stringify(good))) {
      const label = `${LABEL[x.result]}${x.reason ? ` (${x.reason})` : ''}`;
      if (x.result === 'invalid' || x.result === 'error') fail(x.videoId, label);
      else {
        progress.done[x.videoId] = x.result;
        rows.push({ videoId: x.videoId, ok: x.result === 'ok' || x.result === 'exists', label });
      }
    }
  }
  writeFileSync(progressFile, JSON.stringify(progress));
  return rows;
}

const page = readFileSync(join(__dirname, 'import-web.html'), 'utf8');
const store = openStore();
const origin = `http://127.0.0.1:${PORT}`;

createServer((req, res) => {
  const send = (code: number, body: string, type = 'application/json') => {
    res.writeHead(code, { 'content-type': `${type}; charset=utf-8`, 'cache-control': 'no-store' });
    res.end(body);
  };
  // 다른 웹 페이지가 이 주소로 몰래 보내는 것을 막는다.
  if (req.headers.host !== `127.0.0.1:${PORT}`) return send(403, '{}');
  if (req.method === 'GET' && req.url === '/') return send(200, page, 'text/html');
  if (req.method === 'GET' && req.url === '/state') return send(200, JSON.stringify(state()));
  if (req.method === 'POST' && req.url === '/import' && req.headers.origin === origin) {
    const chunks: Buffer[] = [];
    req.on('data', c => chunks.push(c));
    req.on('end', async () => {
      try {
        const rows = await importText(store, Buffer.concat(chunks).toString('utf8'));
        send(200, JSON.stringify({ rows, ...state() }));
      } catch (e) {
        send(500, JSON.stringify({ error: String(e).slice(0, 300) }));
      }
    });
    return;
  }
  send(404, '{}');
}).on('error', e => {
  console.error(`열지 못했어요. 이미 켜진 창이 있으면 닫고 다시 실행해 주세요. (${e.message})`);
  process.exit(1);
}).listen(PORT, '127.0.0.1', () => {
  console.log(`${origin} 에서 열렸어요${dry ? ' (시험 모드: 저장 안 함)' : ''}. 이 창을 닫으면 꺼져요.`);
  // 열린 것을 확인한 뒤에만 브라우저를 띄운다.
  if (!dry) exec(`start "" ${origin}`);
});

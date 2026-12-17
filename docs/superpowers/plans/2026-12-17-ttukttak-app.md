# 뚝딱 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 유튜브 요리 영상을 '공유'하면 재료·단계를 뽑고, 단계별 영상 구간을 반복하며 따라 할 수 있는 안드로이드(이후 아이폰) 앱.

**Architecture:** Expo 앱(`app/`)이 Cloudflare Worker(`server/`)에 videoId를 보내면 Worker가 Gemini Interactions API로 영상을 분석해 검사된 Recipe JSON을 돌려준다. 앱은 SQLite에 저장하고 WebView 속 YouTube IFrame Player로 구간을 반복한다. 공용 타입·검사는 `app/src/shared/`에 두고 서버가 상대 경로로 가져다 쓴다.

**Tech Stack:** Expo SDK 58, TypeScript, expo-router, expo-sqlite, react-native-webview, expo-share-intent 9, expo-keep-awake, expo-clipboard, jest-expo, Cloudflare Workers(wrangler 4), vitest.

**Spec:** `docs/superpowers/specs/2026-12-17-ttukttak-recipe-app-design.md`

## Global Constraints

- 유튜브 공식 임베드 플레이어만. 다운로드·저장·자르기·오프라인 영상 재생·소리만 재생 금지.
- 플레이어 위에 어떤 UI도 겹치지 않는다. 광고·기본 조작 버튼을 가리지 않는다.
- 설명은 유튜버 문장을 옮기지 않고 짧게 새로 쓴다(한국어 출력). 원본 링크와 채널명 표시.
- 영상에 없는 분량은 비우고 화면에 "영상에 안 나옴".
- Gemini 키는 서버에만. Gemini는 무료 한도로 시작, 유료 전환은 사용자에게 먼저 묻는다.
- 하지 않음: 계정, 동기화, 공유, 검색·추천, 스토어 출시, 분량 환산, 타이머.
- Windows에서 안드로이드 빌드 시 `ANDROID_HOME="$LOCALAPPDATA/Android/Sdk"` 지정(현재 미설정). JDK 21 있음.
- 비밀값(`.dev.vars`, `.env`)은 커밋하지 않는다. git push는 사용자에게 먼저 묻는다.

## Review Focus

- 공유로 들어온 글이 링크만이 아니다(제목+URL, `?si=`, shorts, m.youtube) → videoId를 찾는다. (Task 1)
- 모델이 시간을 "1:12" 문자열, 밀리초, 영상 길이 밖 값으로 준다 → 거부하고 한 번 재요청. (Task 1, 3)
- 분석 중 취소했는데 응답이 늦게 도착 → 저장하지 않고 화면을 바꾸지 않는다. (Task 6)
- 이미 저장한 영상을 다시 공유 → 분석 없이 열고, 고친 시간이 덮어써지지 않는다. (Task 6)
- ±2초를 반복해 시작이 끝을 넘거나 0 밖으로 나감 → 최소 1초 구간, 0~영상 길이로 제한. (Task 4)

## Files

```
app/src/shared/{recipe.ts,youtube.ts}      타입, 검사, URL 파싱
app/src/db/recipes.ts                      SQLite 저장소
app/src/player/{playerHtml.ts,Player.tsx}  구간 반복 플레이어
app/src/api/analyze.ts                     서버 호출
app/src/flow/addRecipe.ts                  중복·취소·저장 흐름
app/app/{_layout,index,analyze/[videoId],recipe/[videoId],cook/[videoId]}.tsx
server/src/{index.ts,gemini.ts,prompt.ts}
server/scripts/accuracy.ts                 정확도 시험
```

---

### Task 1: 공용 타입, 검사, URL 파싱

**Files:** Create `.gitignore`, `app/`(`npx create-expo-app@latest app --template blank-typescript`), `app/src/shared/recipe.ts`, `app/src/shared/youtube.ts`; Test `app/__tests__/shared.test.ts`

**Interfaces — Produces:**
```ts
type Ingredient = { dish?: string; name: string; amount?: string };
type Step = { dish?: string; text: string; ingredients: string[]; startSec: number; endSec: number; tip?: string };
type Analysis = { isCooking: boolean; durationSec: number; servings?: string; ingredients: Ingredient[]; steps: Step[] };
type Recipe = Omit<Analysis,'isCooking'> & { videoId: string; title: string; channel: string; createdAt: number };
function parseVideoId(text: string): string | null;
function validateAnalysis(x: unknown): { ok: true; value: Analysis } | { ok: false; reason: string };
```

- [ ] **Step 1:** `git init`, `.gitignore`(node_modules, .env*, .dev.vars, app/android, app/ios, server/accuracy-out), 앱 생성, `npx expo install jest-expo jest @types/jest`, `"test": "jest"`.
- [ ] **Step 2: 실패하는 테스트**
```ts
const ID = 'dQw4w9WgXcQ';
test.each([
  `https://www.youtube.com/watch?v=${ID}&t=10`, `https://youtu.be/${ID}?si=abc`,
  `https://youtube.com/shorts/${ID}`, `https://m.youtube.com/watch?v=${ID}`,
  `https://www.youtube.com/live/${ID}`, `백종원 김치찌개 https://youtu.be/${ID} 보세요`,
])('parse %s', s => expect(parseVideoId(s)).toBe(ID));
test.each(['', 'hello', 'https://vimeo.com/1', `https://evil.com/watch?v=${ID}`, 'https://youtu.be/short'])(
  'reject %s', s => expect(parseVideoId(s)).toBeNull());
const good = { isCooking: true, durationSec: 100, ingredients: [{ name: '양파' }],
  steps: [{ text: '볶으세요', ingredients: ['양파'], startSec: 10, endSec: 20 }] };
const bad = (p: object) => ({ ...good, steps: [{ ...good.steps[0], ...p }] });
test('valid', () => expect(validateAnalysis(good).ok).toBe(true));
test.each([bad({ startSec: '1:12' }), bad({ startSec: -1 }), bad({ startSec: 20, endSec: 20 }),
  bad({ endSec: 20000 }), bad({ text: '' }), { ...good, steps: [] }, null])(
  'invalid %#', x => expect(validateAnalysis(x).ok).toBe(false));
test('not cooking needs no steps', () =>
  expect(validateAnalysis({ isCooking: false, durationSec: 0, ingredients: [], steps: [] }).ok).toBe(true));
```
- [ ] **Step 3:** `cd app && npm test` → FAIL
- [ ] **Step 4:** 구현. 허용 호스트는 youtube.com, www., m., youtu.be. ID는 `[A-Za-z0-9_-]{11}`.
- [ ] **Step 5:** `npm test` → PASS, 커밋 `feat: shared recipe types and url parsing`

### Task 2: Gemini 분석 + 정확도 시험 (관문)

**Files:** Create `server/package.json`, `server/src/prompt.ts`, `server/src/gemini.ts`, `server/scripts/accuracy.ts`; Test `server/test/gemini.test.ts`

**Interfaces — Produces:**
```ts
const PROMPT: string; const SCHEMA: object;   // Analysis의 JSON Schema
function analyzeVideo(videoId: string, env: { GEMINI_API_KEY: string; GEMINI_MODEL: string }, fetchFn?: typeof fetch): Promise<Analysis>;
class AnalyzeError extends Error { code: 'bad_output' | 'quota' | 'upstream' }
```
요청: `POST https://generativelanguage.googleapis.com/v1beta/interactions`, 헤더 `x-goog-api-key`, `Content-Type: application/json`, `Api-Revision: 2026-05-20`, 본문
`{ model, input: [{type:'text',text:PROMPT},{type:'video',uri:'https://www.youtube.com/watch?v=ID'}], response_format: {type:'text',mime_type:'application/json',schema:SCHEMA} }`.
응답 텍스트는 `steps[]` 중 `type==='model_output'`의 `content[].text`를 이어 붙인다. **이 응답 모양은 문서에서 추론한 것이라, Step 5의 첫 실제 호출에서 원본 JSON을 확인하고 테스트 고정값을 맞춘다.**

프롬프트 요구: 요리 영상인지 판단 / 한국어 / 유튜버 문장을 옮기지 않고 짧게 / 없는 분량·재료를 지어내지 않음 / 시간은 영상 시작부터의 정수 초 / 구간은 그 동작이 보이는 장면, 60초 이하 권장 / 요리가 여럿이면 `dish` / `durationSec` 포함.

- [ ] **Step 1: 실패하는 테스트** (가짜 fetch)
  - `returns analysis`: 정상 응답 → 값 반환, URL·헤더·`body.input[1].uri` 확인
  - `retries once on invalid output`: 첫 응답 startSec "1:12", 둘째 정상 → 성공, 호출 2회
  - `fails after two invalid`: `rejects.toMatchObject({code:'bad_output'})`, 호출 2회
  - `maps 429 to quota`, `maps 500 to upstream`: 호출 1회
- [ ] **Step 2:** `cd server && npx vitest run` → FAIL
- [ ] **Step 3:** 구현 (검사는 `../../app/src/shared/recipe`의 `validateAnalysis`)
- [ ] **Step 4:** PASS, 커밋 `feat: gemini video analysis`
- [ ] **Step 5: 정확도 시험.** 사용자에게 필요: Gemini API 키(`server/.dev.vars`), 평소 보는 영상 링크 5개 이상.
  `npx tsx scripts/accuracy.ts <url...>` → 영상마다 `accuracy-out/<videoId>.md`에 재료 목록과 단계별 `https://youtu.be/ID?t=<startSec>` 링크, 끝 시간, 구간 길이를 쓴다. 기본 모델 `gemini-3.8-flash`, `GEMINI_MODEL=gemini-4-hydrogen`으로도 한 번 비교.
- [ ] **Step 6: 관문.** 사용자와 함께 판정. 통과 단계 = 동작이 구간 안에서 잘리지 않고 보이고, 구간 시작 5초 안에 시작하며, 60초 이하(원래 긴 동작 제외). **통과 80% 이상이고 지어낸 재료가 없어야 다음 Task로 간다. 미달이면 멈추고 상의.** 분석 소요 시간도 기록(150초를 넘으면 백그라운드 작업 방식을 상의).

### Task 3: Worker API

**Files:** Create `server/src/index.ts`, `server/wrangler.toml`; Test `server/test/index.test.ts`

**Interfaces — Produces:** `POST /analyze` 헤더 `x-app-token`, 본문 `{videoId}` → 200 `Recipe` | 오류 `{error: code}`:
401 `unauthorized`, 400 `bad_request`, 429 `daily_limit`|`quota`, 404 `not_public`, 422 `not_cooking`, 502 `analysis_failed`.
Env: `GEMINI_API_KEY`, `APP_TOKEN`, `GEMINI_MODEL`, `DAILY_LIMIT="20"`, KV `USAGE`(키 `YYYY-MM-DD`, UTC).
제목·채널은 `https://www.youtube.com/oembed?url=<watchUrl>&format=json`의 `title`, `author_name`; 401/403/404면 `not_public`(Gemini 호출 안 함).

- [ ] **Step 1: 실패하는 테스트:** 위 상태 코드마다 하나씩, `limit reached does not call gemini`, 성공 시 Recipe 필드와 카운터 +1.
- [ ] **Step 2:** FAIL 확인 → **Step 3:** 구현 → **Step 4:** PASS
- [ ] **Step 5:** 배포는 사용자에게 확인 후: `npx wrangler login`(사용자), `wrangler kv namespace create USAGE`, `wrangler secret put` 2개, `wrangler deploy`. 잘못된 토큰 curl → 401.
- [ ] **Step 6:** 커밋 `feat: analyze worker`

### Task 4: 저장소

**Files:** Create `app/src/db/recipes.ts`; Test `app/__tests__/recipes.test.ts`(node:sqlite 어댑터)

**Interfaces — Produces:**
```ts
type Db = Pick<SQLiteDatabase,'execAsync'|'runAsync'|'getAllAsync'|'getFirstAsync'>;
initDb(db: Db): Promise<void>;                    // recipes(videoId TEXT PRIMARY KEY, createdAt INTEGER, json TEXT)
saveRecipe(db, r: Recipe): Promise<void>;         // upsert
getRecipe(db, videoId): Promise<Recipe | null>;
listRecipes(db): Promise<Recipe[]>;               // 최신순
deleteRecipe(db, videoId): Promise<void>;
adjustStep(r: Recipe, i: number, field: 'startSec'|'endSec', delta: number): Recipe;
```

- [ ] **Step 1: 실패하는 테스트:** 저장→조회 동일, 최신순, 삭제 후 null, 같은 ID 저장 시 1건, `adjustStep`: start 1에 -2 → 0; end 100(duration 100)에 +2 → 100; start 18,end 20에 start +2 → 19; 원본 불변.
- [ ] **Step 2~4:** FAIL → 구현 → PASS. **Step 5:** 커밋 `feat: local recipe storage`

### Task 5: 구간 반복 플레이어와 요리 모드

**Files:** Create `app/src/player/playerHtml.ts`, `app/src/player/Player.tsx`, `app/app/cook/[videoId].tsx`; Test `app/__tests__/player.test.ts`, `cook.test.tsx`

**Interfaces — Produces:** `playerHtml(videoId: string): string` (전역 `setSegment(start,end)` 노출, 250ms마다 확인, 범위 밖이면 start로 `seekTo`, 1초 여유를 붙여 0~`getDuration()`로 제한, `ENDED`면 다시 재생, 오류는 `postMessage({type:'error',code})`); `<Player videoId startSec endSec onError />`.
WebView: `source={{ html, baseUrl: 'https://com.ttukttak.app' }}`, `mediaPlaybackRequiresUserAction={false}`, `allowsInlineMediaPlayback`. 높이는 최소 200.

- [ ] **Step 1: 실패하는 테스트:** HTML의 스크립트를 가짜 `YT`로 실행.
  setSegment(10,20): t=21.2 → seekTo(9); t=15 → 호출 없음; t=3 → seekTo(9). setSegment(0,5) → 시작 0. ENDED → seekTo+playVideo. onError(150) → 메시지 전송.
  요리 화면: `3 / 8` 형식, 첫 단계에서 이전 비활성, 마지막에서 다음 비활성, 분량 없으면 "영상에 안 나옴".
- [ ] **Step 2~4:** FAIL → 구현 → PASS. 화면: 플레이어 아래(겹치지 않음)에 단계 번호, 큰 글씨, 재료·분량, tip, ±2초 보정(시작/끝, `adjustStep`+`saveRecipe`), 재료 보기, 높이 64 이상의 이전/다음. `useKeepAwake()`. 플레이어 오류면 글 단계 유지 + "유튜브에서 열기".
- [ ] **Step 5:** 커밋 `feat: cook mode with segment loop`

### Task 6: 추가 흐름, 목록, 레시피 화면

**Files:** Create `app/src/api/analyze.ts`, `app/src/flow/addRecipe.ts`, `app/app/{_layout,index}.tsx`, `app/app/analyze/[videoId].tsx`, `app/app/recipe/[videoId].tsx`; Test `app/__tests__/flow.test.ts`

**Interfaces — Produces:**
```ts
requestAnalysis(videoId: string, signal: AbortSignal): Promise<Recipe>; // 180초 제한, EXPO_PUBLIC_API_URL / EXPO_PUBLIC_APP_TOKEN
class ApiError extends Error { code: string }  // 서버 code + 'offline' | 'timeout'
addRecipe(db: Db, videoId: string, signal: AbortSignal, request?: typeof requestAnalysis): Promise<'saved'|'exists'|'cancelled'>;
```

- [ ] **Step 1: 실패하는 테스트:** 있는 ID → 'exists', request 미호출; 성공 → 'saved', 저장됨; abort 후 응답 도착 → 'cancelled', 저장 안 됨; 오류는 ApiError 그대로; fetch TypeError → 'offline'.
- [ ] **Step 2~4:** FAIL → 구현 → PASS
- [ ] **Step 5:** 화면: 목록(썸네일 `https://i.ytimg.com/vi/ID/hqdefault.jpg`, 제목, 채널, "붙여넣기" 버튼) / 분석 중(취소, 오류 코드별 한국어 안내 + 다시 시도) / 레시피(인분, 재료, 단계, 원본 링크, 채널, 요리 시작, 글자 수정, 삭제 확인).
- [ ] **Step 6:** 커밋 `feat: add, list and view recipes`

### Task 7: '공유' 받기와 안드로이드 실기기

**Files:** Modify `app/app.json`(package·bundleIdentifier `com.ttukttak.app`, scheme `ttukttak`, plugin `expo-share-intent` `androidIntentFilters: ["text/*"]`), `app/app/_layout.tsx`; Test `app/__tests__/share.test.ts`

**Interfaces — Produces:** `routeForShare(text: string): string` → `/analyze/<id>` 또는 `/?error=not_youtube`.

- [ ] **Step 1:** 테스트(유튜브 글 → 분석 경로, 그 외 → 오류 경로) → FAIL → 구현 → PASS
- [ ] **Step 2:** `npx expo install expo-share-intent expo-dev-client`(README의 설정 단계 따름), `npx expo run:android --device`. 사용자: USB 디버깅 켠 폰 연결.
- [ ] **Step 3: 실기기 확인:** 앱 꺼짐/켜짐 각각에서 유튜브 공유, 쇼츠, 구간 반복, 자동 재생, 오류 153 없음, 화면 안 꺼짐, 비행기 모드 안내.
- [ ] **Step 4:** 커밋 `feat: receive shared youtube links`

### Task 8: 아이폰 (Mac에서)

**Files:** Create `README.md`(설치, 환경 변수, Mac 순서), Modify `app/app.json`(`iosActivationRules: { NSExtensionActivationSupportsWebURLWithMaxCount: 1, NSExtensionActivationSupportsText: true }`)

- [ ] **Step 1:** README 작성, 설정 추가, `npm test` PASS, 커밋
- [ ] **Step 2:** 원격 저장소 주소를 사용자에게 받고 확인 후 push
- [ ] **Step 3 (Mac):** clone, `npm install`, `.env` 복사, `npx expo run:ios --device`, Apple 개발자 서명, Task 7 Step 3 반복

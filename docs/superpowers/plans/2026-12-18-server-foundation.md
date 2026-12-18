# 서버 기반 (자동 저장·제한·신고·검색) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** 앱이 영상 분석을 휴대폰에서 직접 부르지 않고 서버 함수에 맡기고, 서버는 같은 영상을 한 번만 분석해 저장하며 하루 제한·월 1만 원 지출 막기·신고·유튜브 검색을 지킨다.

**Architecture:** `functions/`(Firebase Cloud Functions 2세대, TypeScript)에 순수 함수 핵심(제한·잠금·분석 흐름)과 얇은 어댑터(Firestore, Gemini REST, oEmbed, YouTube Data API)를 나눈다. 핵심은 `Store` 인터페이스에 대해 쓰고 메모리 구현으로 테스트한다. 앱은 `@react-native-firebase/functions` 의 callable 로 부른다.

**Tech Stack:** firebase-functions v6(2세대), firebase-admin, Node 22, vitest, TypeScript. 앱은 @react-native-firebase/functions 추가.

**Spec:** docs/superpowers/specs/2026-12-18-recipe-management-design.md (이 계획은 그 문서의 1단계 "서버 기반"), docs/superpowers/specs/2026-12-17-ttukttak-release-design.md ("서버 (3단계)")

## Global Constraints
- Firebase 프로젝트는 `ttukttak-recipe-nrqhz` 하나만 쓴다. 모든 firebase 명령에 `--project ttukttak-recipe-nrqhz` 를 붙이고, 이 PC 의 기본 프로젝트(geosil-47b9a, 거실 앱)에는 어떤 것도 배포·변경하지 않는다.
- 배포(`firebase deploy`)와 Blaze·Firestore 만들기는 사용자가 확인한 뒤에만 한다. git push 하지 않는다. 커밋은 사용자가 요청할 때만.
- 서버 저장은 재료·분량·짧은 단계 글·구간·분류·제목·채널명·원본 링크만. 자막 원문과 영상은 저장하지 않는다.
- 새 분석은 한 사람 하루 3개(성공과 "요리 아님"만), 시도는 하루 6번, 같은 영상이 3번 실패하면 그날은 정지.
- 지출: 월 한도 10000원. 서버가 호출마다 토큰으로 비용을 어림해 하루·월 합계를 세고 넘으면 새 분석만 멈춘다. 저장된 레시피는 계속 열린다.
- 사용자 인증은 Firebase 익명 로그인, 함수는 App Check 필수(`enforceAppCheck: true`), 인증 없으면 거부.
- Firestore 규칙은 클라이언트의 읽기·쓰기를 모두 막는다. 모든 접근은 함수(관리자 권한)로만.
- 유튜브 제목·채널명은 저장한 지 30일이 넘으면 서버가 oEmbed 로 새로 받는다. 못 받으면 그대로 둔다.
- 앱 화면 글에 "AI", "분석", "생성", "추출"을 쓰지 않는다. 짧은 해요체.
- 서버 비밀키(GEMINI_API_KEY, YOUTUBE_API_KEY)는 Secret Manager(`defineSecret`)에만 둔다. 저장소와 앱에 넣지 않는다. Gemini 키는 결제 계정이 연결된 유료 프로젝트의 것이어야 한다(무료는 입력·출력이 제품 개선에 쓰인다).
- 명령은 `functions/` 또는 `app/` 에서. 작업마다 해당 폴더의 `npm test` 와 `npx tsc --noEmit` 통과.

## Review Focus
1. 같은 영상을 두 사람이 동시에 요청 → 분석은 한 번, 두 번째는 첫 결과를 받는다 (Task 3, 4).
2. 분석 도중 서버가 죽어 잠금이 남음 → 잠금은 만료되어 다음 요청이 이어받는다 (Task 3).
3. 한도에 막힌 사용자가 이미 저장된 영상을 요청 → 한도를 쓰지 않고 열린다 (Task 4).
4. 월 한도 초과 상태 → 새 분석만 막히고 저장된 레시피는 열린다 (Task 2, 4).
5. 비용 어림이 실제보다 낮으면 한도가 뚫린다 → 가격 상수는 설정 한 곳에 두고 Task 8에서 실제 청구와 대조한다.

---

## 파일 구조
- `functions/src/shared/` — app/src/shared 의 prompt.ts, recipe.ts, ingredientDict.ts, category.ts 복사본(스크립트로 동기화, 직접 고치지 않음)
- `functions/src/config.ts` — 한도, 가격, 모델 이름, 지역
- `functions/src/store.ts` — `Store` 인터페이스와 `MemoryStore`
- `functions/src/usage.ts` — 사용자·영상·전체 한도와 지출 계산
- `functions/src/videos.ts` — 영상 문서와 잠금
- `functions/src/analyze.ts` — 분석 흐름 (핵심)
- `functions/src/adapters/{firestore,gemini,oembed,youtube}.ts` — 바깥 세상과 닿는 얇은 부분
- `functions/src/index.ts` — callable 들 (`analyze`, `search`, `report`)
- `firestore.rules`, `firebase.json`, `.firebaserc` (저장소 루트)
- 앱: `app/src/api/analyze.ts`, `app/src/api/call.ts`(새), `app/src/flow/messages.ts`

---

### Task 1: functions 뼈대와 shared 동기화

**Files:**
- Create: `functions/package.json`, `functions/tsconfig.json`, `functions/vitest.config.ts`, `functions/scripts/sync-shared.mjs`, `functions/src/config.ts`, `firebase.json`, `.firebaserc`, `firestore.rules`
- Test: `functions/test/shared.test.ts`

**Interfaces:**
- Produces: `config` 객체 — `{ region: 'asia-northeast3', model: string, promptVersion: string, newPerUserPerDay: 3, attemptsPerUserPerDay: 6, failsPerVideoPerDay: 3, maxDurationSec: 1800, lockTtlMs: 330000, dailyCapKrw: number, monthlyCapKrw: 10000, price: { inputPerMTokKrw: number, outputPerMTokKrw: number }, metaRefreshMs: 30*24*3600*1000, searchCacheMs: 24*3600*1000 }`

- [ ] **Step 1: 테스트** — `shared.test.ts`: `functions/src/shared/{prompt,recipe,ingredientDict,category}.ts` 가 `app/src/shared` 의 같은 이름 파일과 내용이 같다(복사본이 어긋나면 실패). `config.monthlyCapKrw` 는 10000, `newPerUserPerDay` 3, `attemptsPerUserPerDay` 6.
- [ ] **Step 2: 실패 확인** — `cd functions && npx vitest run` → FAIL (파일 없음).
- [ ] **Step 3: 구현** — `sync-shared.mjs` 가 네 파일을 복사한다(`npm run sync`, `pretest` 에 연결하지 않고 어긋남은 테스트가 잡는다). `.firebaserc` 의 default 를 `ttukttak-recipe-nrqhz` 로 고정, `firebase.json` 은 functions(codebase default, source `functions`)와 firestore rules 만. `firestore.rules` 는 `allow read, write: if false;`. `dailyCapKrw` 는 `monthlyCapKrw / 20` 로 잠정(Task 8에서 실측 후 확정), 가격 상수는 Gemini 가격표를 확인해 넣고 출처 URL 을 주석에 적는다.
- [ ] **Step 4: 통과 확인** — `npx vitest run` PASS, `npx tsc --noEmit` 통과.
- [ ] **Step 5: 커밋(사용자가 요청할 때만)** — `feat(functions): scaffold with shared sync and firestore lockdown`

---

### Task 2: 한도와 지출 (usage.ts, store.ts)

**Files:** Create `functions/src/store.ts`, `functions/src/usage.ts`; Test `functions/test/usage.test.ts`

**Interfaces:**
- Produces:
  - `interface Store { get<T>(path: string): Promise<T | undefined>; set(path: string, value: unknown): Promise<void>; update<T>(path: string, fn: (cur: T | undefined) => T): Promise<T> }` — `update` 는 한 문서에 대해 원자적(Firestore 는 트랜잭션, MemoryStore 는 순차 실행).
  - `class MemoryStore implements Store`
  - `type Denied = 'daily_limit' | 'attempt_limit' | 'video_failed_today' | 'budget'`
  - `checkAllowed(store, { uid, videoId, now }): Promise<{ ok: true } | { ok: false; reason: Denied }>`
  - `recordAttempt(store, { uid, videoId, now }): Promise<void>` (시도 +1)
  - `recordSuccess(store, { uid, now }): Promise<void>` (새 분석 +1)
  - `recordFailure(store, { videoId, now }): Promise<void>`
  - `recordSpend(store, { now, inputTokens, outputTokens }): Promise<number>` (어림 원, 하루·월 합계에 더함)
- 날짜 키는 한국 시간(UTC+9) 기준 `YYYY-MM-DD`, 월은 `YYYY-MM`.

- [ ] **Step 1: 테스트** (usage.test.ts)
  - `allows a fresh user` — 빈 저장소에서 ok.
  - `blocks the 4th new analysis in a day` — recordSuccess 3번 뒤 checkAllowed → `daily_limit`; 다음날 0시(한국) 뒤에는 ok.
  - `blocks the 7th attempt` — recordAttempt 6번 뒤 → `attempt_limit`.
  - `blocks a video after 3 failures that day` — recordFailure 3번 → `video_failed_today`; 다른 영상은 ok.
  - `blocks all new analyses when today's spend reaches the daily cap` / `...month's spend reaches 10000` → `budget`.
  - `recordSpend converts tokens to won with config.price` — 입력 1,000,000토큰·출력 0이면 `price.inputPerMTokKrw`.
- [ ] **Step 2: 실패 확인** — FAIL (모듈 없음).
- [ ] **Step 3: 구현** — 문서 경로 `usage/{uid}_{date}`, `videoFails/{videoId}_{date}`, `spend/day_{date}`, `spend/month_{yyyymm}`. `checkAllowed` 는 읽기만 한다. 순서: budget → video_failed_today → attempt_limit → daily_limit.
- [ ] **Step 4: 통과 확인** — `npx vitest run test/usage.test.ts` PASS.
- [ ] **Step 5: 커밋(요청 시)** — `feat(functions): per-user, per-video and spend limits`

---

### Task 3: 영상 문서와 잠금 (videos.ts)

**Files:** Create `functions/src/videos.ts`; Test `functions/test/videos.test.ts`

**Interfaces:**
- Consumes: `Store`, `MemoryStore`, `config`
- Produces:
  - `type VideoDoc = { videoId: string; status: 'ok' | 'not_cooking'; recipe?: Recipe-without-user-fields; title: string; channel: string; noEmbed?: boolean; promptVersion: string; model: string; createdAt: number; metaAt: number; verified: boolean; ratingSum: number; ratingCount: number; saves: number; reports: number }` — 별점·담은 수·확인됨 칸을 처음부터 만든다(값은 0·false).
  - `getVideo(store, videoId): Promise<VideoDoc | undefined>`
  - `putVideo(store, doc): Promise<void>`
  - `acquireLock(store, videoId, owner, now): Promise<boolean>` — 이미 만료 전 잠금이 있으면 false.
  - `releaseLock(store, videoId, owner): Promise<void>`
  - `waitForVideo(store, videoId, { until: number, pollMs: number, sleep }): Promise<VideoDoc | undefined>`

- [ ] **Step 1: 테스트**
  - `lock is exclusive` — 같은 영상에 두 owner 가 acquire 하면 한쪽만 true.
  - `expired lock can be taken over` — `lockTtlMs` 가 지난 뒤 다른 owner 가 true.
  - `release by non-owner does nothing`.
  - `waitForVideo returns the doc once it appears` — sleep 을 가짜로 두고 두 번째 폴링에 문서를 넣으면 반환. 시간이 지나도 없으면 undefined.
  - `new video doc starts with zeroed rating and unverified`.
- [ ] **Step 2: 실패 확인**, **Step 3: 구현**(잠금 문서 `locks/{videoId}` = `{ owner, expiresAt }`, `update` 로 원자적), **Step 4: 통과 확인**, **Step 5: 커밋(요청 시)**.

---

### Task 4: 분석 흐름 (analyze.ts)

**Files:** Create `functions/src/analyze.ts`; Test `functions/test/analyze.test.ts`

**Interfaces:**
- Consumes: Task 2·3 의 함수들
- Produces:
  - `type Deps = { store: Store; now: () => number; sleep: (ms: number) => Promise<void>; oembed: (videoId: string) => Promise<{ status: 'ok'; title: string; channel: string } | { status: 'no_embed' } | { status: 'not_public' } | { status: 'error' }>; gemini: (videoId: string) => Promise<{ analysis: Analysis; inputTokens: number; outputTokens: number }> }`
  - `type Result = { ok: true; video: VideoDoc; fromCache: boolean } | { ok: false; code: 'not_cooking' | 'not_public' | 'too_long' | 'daily_limit' | 'attempt_limit' | 'video_failed_today' | 'budget' | 'analysis_failed' | 'busy' }`
  - `analyzeVideo(deps: Deps, input: { uid: string; videoId: string }): Promise<Result>`

흐름: 저장된 문서가 있으면(ok) 한도를 쓰지 않고 반환(메타 30일 지났으면 oEmbed 로 갱신, 실패해도 그대로). 'not_cooking' 문서면 `not_cooking` 반환. 없으면 → checkAllowed → recordAttempt → 잠금 얻기(못 얻으면 waitForVideo 로 기다렸다 결과 사용, 시간 초과 시 `busy`) → oembed(공개 확인) → 길이 확인(`analysis.durationSec > maxDurationSec` 이면 저장 없이 `too_long`) → gemini → 재료 이름 정리(Task 4 Step 3 참고) → 저장 → recordSuccess/recordSpend → 잠금 풀기. 요리 아님은 `status:'not_cooking'` 으로 저장하고 recordSuccess 도 센다. 그 밖의 실패는 저장하지 않고 recordFailure.

- [ ] **Step 1: 테스트**
  - `returns a stored recipe without spending any limit` — 한도에 걸린 사용자도 저장된 영상은 열린다.
  - `analyzes once for two simultaneous requests` — 같은 영상에 `Promise.all` 두 요청, gemini 호출은 1번, 둘 다 같은 문서.
  - `stores not_cooking and does not call gemini again`.
  - `rejects videos over 30 minutes and stores nothing`.
  - `private video → not_public, nothing stored, failure recorded`.
  - `bad gemini output twice → analysis_failed, failure recorded, attempt counted, no success counted`.
  - `over budget → budget, gemini not called`; `budget does not block stored videos`.
  - `takes over an expired lock`.
  - `refreshes title and channel when older than 30 days; keeps old ones if oembed fails`.
  - `ingredient names are normalized with the dictionary before saving` — "다진 마늘" 재료가 "마늘" + amount 에 "(다진 것)" 로 저장.
  - `no_embed videos are stored with noEmbed true and empty title/channel from the model's dishName`.
- [ ] **Step 2: 실패 확인**.
- [ ] **Step 3: 구현** — 이름 정리: `shared/ingredientDict` 의 `STRIP_MODIFIERS`·사전을 쓰고, 사전에 대표 이름이 있으면 그것으로, 손질 말이 떨어져 나가면 amount 끝 괄호에 붙인다. 앱의 `pantry.ts key()` 와 같은 규칙이 필요하면 그 함수를 shared 로 옮겨 쓰되 앱 테스트가 계속 통과해야 한다. 어림 비용은 `recordSpend`.
- [ ] **Step 4: 통과 확인** — `npx vitest run` 전체 PASS.
- [ ] **Step 5: 커밋(요청 시)**.

---

### Task 5: 어댑터와 `analyze` 함수, 규칙

**Files:** Create `functions/src/adapters/{firestore,gemini,oembed}.ts`, `functions/src/index.ts`; Test `functions/test/adapters.test.ts`, `functions/test/index.test.ts`

**Interfaces:**
- Produces: `firestoreStore(db): Store`(`update` 는 `runTransaction`), `geminiRest(env): Deps['gemini']`(기존 `server/src/gemini.ts` 의 REST 호출·재시도 규칙을 그대로 옮기고 `usageMetadata` 의 토큰 수를 돌려준다), `oembedFetch(fetch): Deps['oembed']`(401=no_embed, 403/404=not_public), `export const analyze = onCall({ region, secrets: [GEMINI_API_KEY], enforceAppCheck: true, timeoutSeconds: 300, memory: '512MiB' }, handler)`.
- callable 입력 `{ videoId: string }`, 출력 `{ ok: true, recipe: AppRecipe, fromCache: boolean } | { ok: false, code }`. `videoId` 는 11자 `[A-Za-z0-9_-]` 가 아니면 `invalid`. 로그인 안 한 요청은 `unauthenticated`.

- [ ] **Step 1: 테스트**
  - `oembed maps 401→no_embed, 403/404→not_public, ok→title/channel`.
  - `gemini adapter returns tokens from usageMetadata and retries once on invalid JSON`(가짜 fetch).
  - `handler rejects missing auth and bad videoId`.
  - `handler maps Result to the callable payload`(핵심은 가짜 deps).
  - `firestore.rules denies every read and write`(규칙 파일 문자열이 `if false` 만 가진다).
- [ ] **Step 2: 실패 확인**, **Step 3: 구현**(`server/` 는 건드리지 않는다), **Step 4: 통과 확인**, **Step 5: 커밋(요청 시)**.

---

### Task 6: `search` 와 `report` 함수

**Files:** Create `functions/src/adapters/youtube.ts`, `functions/src/search.ts`, `functions/src/report.ts`; Modify `functions/src/index.ts`; Test `functions/test/search.test.ts`, `functions/test/report.test.ts`

**Interfaces:**
- `searchVideos(deps, { query, now }): Promise<{ ok: true; items: { videoId: string; title: string; channel: string; thumb: string; analyzed: boolean }[] } | { ok: false; code: 'search_quota' }>` — 질의는 앞뒤 공백 제거·소문자·"레시피" 덧붙임 후 24시간 캐시(`searchCache/{hash}`). 결과마다 `videos/{id}` 가 있으면 `analyzed: true`. 유튜브가 한도 오류를 주면 `search_quota`.
- `reportRecipe(store, { uid, videoId, reason, now }): Promise<'ok' | 'unknown_video' | 'too_many'>` — `reports/{auto}` 에 사유(최대 200자)를 저장하고 영상의 `reports` 를 +1, `verified` 를 false 로. 한 사람이 같은 영상을 하루 한 번만.
- callable `search`(YOUTUBE_API_KEY 비밀키), `report` 도 App Check 필수·인증 필수.

- [ ] **Step 1: 테스트** — `search caches the same query for 24h`, `search flags analyzed videos`, `search returns search_quota on youtube 403 quotaExceeded`, `report stores reason, increments reports, drops verified`, `report dedupes per user per video per day`, `report on unknown video`.
- [ ] **Step 2~5** 실패 확인 → 구현 → 통과 → 커밋(요청 시).

---

### Task 7: 앱이 서버를 부르게 바꾸기

**Files:** Modify `app/package.json`(@react-native-firebase/functions), `app/app.json`(plugins 확인), `app/src/api/analyze.ts`; Create `app/src/api/call.ts`; Modify `app/src/flow/messages.ts`; Delete `app/src/api/model.ts` 와 앱의 `@react-native-firebase/ai` 의존성(앱이 더는 Gemini 를 직접 부르지 않는다); Test `app/__tests__/analyze.test.tsx`, `app/__tests__/api.test.ts`, `app/__tests__/wording.test.ts`

**Interfaces:**
- Consumes: callable `analyze` (Task 5)
- Produces: `requestAnalysis(videoId, signal, deps?)` 는 그대로의 시그니처, 반환 `Recipe`(앱 타입, `createdAt` 은 폰에서 현재 시각). 서버 코드 → `ApiError` 코드: not_cooking, not_public, too_long, daily_limit, attempt_limit, video_failed_today, budget, busy, unauthenticated→unauthorized, 네트워크 → offline, 그 밖 → analysis_failed.
- `messages.ts` 에 새 코드의 안내 글(짧은 해요체, 금지어 없음): daily_limit "오늘은 새 요리를 3개까지 가져올 수 있어요. 내일 다시 해 주세요.", attempt_limit "오늘 시도를 너무 많이 했어요. 내일 다시 해 주세요.", video_failed_today "이 영상은 오늘 가져오지 못했어요. 내일 다시 해 주세요.", budget "지금은 새 요리를 가져올 수 없어요. 이미 있는 요리는 볼 수 있어요.", too_long "30분이 넘는 영상은 가져올 수 없어요."

- [ ] **Step 1: 테스트** — 서버 응답 각 코드가 올바른 `ApiError.code` 가 되고 `messages` 에 글이 있는 테스트, 서버가 준 레시피가 `saveRecipe` 로 저장 가능한 모양인 테스트, abort 시 `cancelled`, 타임아웃. 기존 `analyze.test.tsx` 의 oEmbed 직접 호출 테스트는 서버 호출 기준으로 바꾼다. `wording.test.ts` 가 새 문구의 금지어를 검사한다.
- [ ] **Step 2: 실패 확인**.
- [ ] **Step 3: 구현** — `call.ts` 는 `getFunctions(getApp(), 'asia-northeast3')` 의 `httpsCallable('analyze')`, App Check 는 `model.ts` 에 있던 초기화(디버그 토큰 분기)를 `call.ts` 로 옮긴다. 폰에서 oEmbed 를 따로 부르지 않는다(서버가 한다).
- [ ] **Step 4: 통과 확인** — `app/` 에서 `npx tsc --noEmit` 과 `npx jest` 전체 통과. 네이티브 의존성이 늘었으므로 빌드가 필요하다고 사용자에게 알린다(빌드는 사용자가 요청할 때만).
- [ ] **Step 5: 커밋(요청 시)**.

---

### Task 8: 배포 전 점검과 실측 (사용자 확인 필요)

**Files:** Create `functions/scripts/cost-probe.ts`, `docs/superpowers/specs/2026-12-18-server-deploy-checklist.md`

- [ ] **Step 1: 사용자에게 요청** — Blaze 전환 확인, Firestore 데이터베이스 만들기(`asia-northeast3`), Gemini 유료 키 발급, YouTube Data API 사용 설정과 키, 이 네 가지를 비밀키로 등록(`firebase functions:secrets:set GEMINI_API_KEY --project ttukttak-recipe-nrqhz`). 키 값은 사용자가 직접 입력한다.
- [ ] **Step 2: 실측** — 짧은 요리 영상 2~3개로 `cost-probe.ts` 를 돌려 토큰과 어림 원을 기록하고, 콘솔 청구와 대조해 `config.price` 와 `dailyCapKrw` 를 확정한다. 숫자와 근거를 체크리스트 문서에 적는다.
- [ ] **Step 3: 배포 확인** — 사용자 승인 후 `firebase deploy --only functions,firestore:rules --project ttukttak-recipe-nrqhz`. 승인 전에는 `firebase emulators:start --only functions,firestore` 로 로컬에서만 확인한다.
- [ ] **Step 4: 끝에서 끝까지** — 에뮬레이터(사용자 요청 시)에서 실제 링크 하나로 가져오기 → 같은 링크를 다시 가져오기(AI 비용 0 확인) → 다른 계정 상태에서 같은 영상(저장본 반환) 확인, 결과를 문서에 적는다.

## 이 계획에 넣지 않은 것 (다음 계획)
- 앱 화면: "유튜브에서 찾기" 목록, "바로 열림" 표시, 신고 버튼, 한도 안내 화면 — 화면이 바뀌므로 시안을 먼저 보여 드린 뒤 별도 계획으로.
- 미리보기·하트 복사·수정됨·별점 공개·확인됨 배지·운영자 관리 화면·백업·계정 (레시피 관리 설계의 2~5단계).
- `server/`(Cloudflare) 폴더 삭제: 새 서버가 동작하는 걸 확인한 뒤 사용자에게 확인하고 지운다.

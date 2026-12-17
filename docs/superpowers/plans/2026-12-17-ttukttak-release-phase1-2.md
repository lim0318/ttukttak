# 뚝딱 출시 버전 1·2단계 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** 홈·장보기·설정으로 정리된 새 화면(가. 사진첩, 대파 초록)과 인분 조절, 장보기 목록, 쿠팡 검색 열기.

**Architecture:** 계산은 app/src/shared 의 순수 함수, 저장은 app/src/db (SQLite), 화면은 expo-router 의 (tabs) 그룹. 서버는 건드리지 않는다.

**Tech Stack:** Expo SDK 58, TypeScript, expo-sqlite, jest-expo, @expo/vector-icons(추가), expo-font(추가)

**Spec:** docs/superpowers/specs/2026-12-17-ttukttak-release-design.md, 시안 docs/mockups/design.html

## Global Constraints
- 색: 바탕 #ffffff, 글자 #17211a, 흐린 글자 #66726a, 옅은 면 #eef2ee, 선 #e5eae5, 강조 #245c3a. 색 값은 app/src/theme.ts 에만 쓴다.
- 글꼴 Pretendard (OFL, 라이선스 파일 함께 넣음). 아이콘은 Feather 한 모음. 그라데이션·이모지 금지.
- 화면 글에 "AI", "분석", "생성", "추출"을 쓰지 않는다. 짧은 해요체.
- 플레이어 위에 UI 를 겹치지 않는다. playerHtml 의 viewport 와 자막 끄기는 유지한다.
- 기존에 저장된 레시피는 그대로 열려야 한다.
- 명령은 app/ 에서. 작업마다 `npm test` 와 `npx tsc --noEmit` 통과 후 커밋. git push 하지 않는다.

## Review Focus
- 읽을 수 없는 분량("적당히", "한 줌", 없음): 인분을 바꿔도 그대로.
- 옛 레시피(dishName, category 없음): 제목으로 보이고 오류 없음.
- 같은 레시피를 두 번 담기: 분량이 두 배가 되지 않는다.
- 단위가 다른 같은 재료: 더하지 않고 나란히.
- 앱 업데이트 후 첫 실행: 기존 데이터 보존.

---

### Task 1: 분량 계산
**Files:** Create `app/src/shared/amount.ts`, Test `app/__tests__/amount.test.ts`
**Interfaces:** Produces `scaleAmount(amount: string | undefined, factor: number): string | undefined`, `baseServings(servings?: string): number | null`, `addAmounts(amounts: (string|undefined)[]): string`
- [ ] 실패 테스트
```ts
test.each([['2스푼',2,'4스푼'],['1/2개',2,'1개'],['0.3스푼',3,'0.9스푼'],['2~3개',2,'4~6개'],['1과 1/2컵',2,'3컵'],['300g',0.5,'150g'],['적당히',2,'적당히'],['한 줌',2,'한 줌']])('%s x%d', (a,f,out) => expect(scaleAmount(a,f)).toBe(out));
test('없는 분량', () => expect(scaleAmount(undefined,2)).toBeUndefined());
test('인분', () => { expect(baseServings('2~3인분')).toBe(2); expect(baseServings('넉넉히')).toBeNull(); });
test('합치기', () => { expect(addAmounts(['1모','1모'])).toBe('2모'); expect(addAmounts(['1모','200g'])).toBe('1모 + 200g'); expect(addAmounts([undefined,'2개'])).toBe('2개'); expect(addAmounts(['적당히','적당히'])).toBe('적당히'); });
```
- [ ] 실패 확인 `npx jest amount` → 모듈 없음
- [ ] 구현. 결과는 소수 둘째 자리에서 반올림하고 끝의 0 을 지운다.
- [ ] 통과 확인, 커밋 `feat: scale and add ingredient amounts`

### Task 2: 저장 확장 (즐겨찾기, 최근, 인분, 설정, 장보기)
**Files:** Modify `app/src/db/recipes.ts`; Create `app/src/db/meta.ts`, `app/src/db/shopping.ts`; Test `app/__tests__/storage.test.ts` (node:sqlite 로 Db 흉내, recipes.test.ts 방식을 따른다)
**Interfaces:**
- `initDb(db)` 가 새 표도 만든다: `recipe_state(videoId TEXT PRIMARY KEY, favorite INTEGER DEFAULT 0, viewedAt INTEGER, servings REAL, have TEXT)`, `settings(key TEXT PRIMARY KEY, value TEXT)`, `shopping(id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, amount TEXT, videoId TEXT, dish TEXT, checked INTEGER DEFAULT 0)`, `pantry(name TEXT PRIMARY KEY)`
- meta.ts: `type RecipeState={favorite:boolean;viewedAt?:number;servings?:number;have:string[]}`; `getState(db,id)`, `setState(db,id,patch)`, `listStates(db): Promise<Record<string,RecipeState>>`; `type Settings={autoLoop:boolean;fontScale:1|1.15|1.3;keepAwake:boolean}` (기본 true,1,true), `getSettings(db)`, `setSetting(db,key,value)`
- shopping.ts: `addFromRecipe(db, videoId, dish, items:{name:string;amount?:string}[])` (같은 videoId 의 기존 줄을 지우고 다시 넣음. pantry 에 있으면 checked=1), `addManual(db,name)`, `listShopping(db): Promise<ShoppingLine[]>` (`{name,amount,dishes:string[],ids:number[],checked:boolean}`, 이름 trim 으로 합침, 체크된 것은 뒤), `setChecked(db,ids,checked)`, `clearChecked(db)`, `setPantry(db,name,on)`
- `deleteRecipe` 는 recipe_state 를 지운다. 장보기 줄은 남긴다.
- [ ] 실패 테스트: `옛 표만 있는 DB 에서 initDb 후 레시피 유지`, `같은 레시피를 두 번 담아도 양이 같다`, `다른 레시피의 같은 재료는 합쳐 2모`, `pantry 재료는 체크되어 들어간다`, `clearChecked 는 체크된 줄만`, `설정 기본값과 저장`
- [ ] 실패 확인 → 구현 → 통과 → 커밋 `feat: favorites, settings and shopping storage`

### Task 3: 요리 이름과 말투
**Files:** Modify `app/src/shared/recipe.ts` (`dishName?: string` 와 검사), `app/src/shared/prompt.ts`, `app/src/api/model.ts` (선택 속성), `app/src/flow/messages.ts`; Create `app/src/shared/title.ts`; Test `app/__tests__/shared.test.ts`
**Interfaces:** `displayName(r:{dishName?:string;title:string}): string`
- [ ] 실패 테스트: dishName 우선, 빈 문자열이면 title; `validateAnalysis` 가 문자열 아닌 dishName 거절; `errorMessage` 의 모든 값이 /AI|분석|생성|추출|App Check/ 와 맞지 않음
- [ ] 구현. 프롬프트에 "dishName 은 15자 이내 요리 이름", "단계 글은 요리책처럼 짧게. '맛있게', '꿀팁' 같은 군더더기를 쓰지 않는다" 추가.
- [ ] 통과 → 커밋 `feat: short dish names and plain wording`

### Task 4: 테마, 글꼴, 탭, 홈
**Files:** Create `app/src/theme.ts`, `app/assets/fonts/`, `app/src/app/(tabs)/_layout.tsx`, `(tabs)/index.tsx`(기존 index 이동), `(tabs)/shopping.tsx`, `(tabs)/settings.tsx`, `app/src/app/add.tsx`, `app/src/components/RecipeCard.tsx`, `app/src/flow/homeList.ts`; Modify `_layout.tsx`, `Button.tsx`, `Chips.tsx`, `analyze/[videoId].tsx`; Test `app/__tests__/home.test.ts`
**Interfaces:** `homeSections(recipes, states, query, category): { recent: Recipe|null; favorites: Recipe[]; all: Recipe[] }` — 검색어는 요리 이름·제목·재료 이름에서 찾고, 검색 중에는 recent/favorites 를 비운다.
- [ ] 실패 테스트: 재료 "두부" 검색, 최근은 viewedAt 가장 큰 것, 즐겨찾기 분리, 옛 레시피 포함
- [ ] `npx expo install @expo/vector-icons expo-font`, Pretendard Regular·SemiBold·Bold OTF 와 LICENSE 를 assets/fonts 에 넣기
- [ ] 시안 "가" 대로 구현: 홈(검색, +, 최근 큰 사진, 즐겨찾기 가로 줄, 칩, 2열 카드, 진행 중 항목, 카드 길게 눌러 즐겨찾기·삭제, 빈 화면 안내), 추가 화면(붙여넣기, 공유 방법)
- [ ] 화면 문구에서 금지어 제거 (`grep -rnE "AI|분석|생성|추출" src/app src/components` 결과에 화면 문자열 없음)
- [ ] 테스트·tsc 통과 → 커밋 `feat: tabbed home with photo layout`

### Task 5: 레시피·요리 화면, 설정, 인분 조절
**Files:** Modify `recipe/[videoId].tsx`, `cook/[videoId].tsx`, `CookView.tsx`, `format.ts`, `player/Player.tsx`, `player/playerHtml.ts`, `(tabs)/settings.tsx`; Test `cook.test.tsx`, `player.test.ts`
**Interfaces:** `amountLabel(i, factor=1)`, `stepIngredients(recipe, step, factor=1)`; Player prop `loop:boolean`, 페이지 함수 `window.setLoop(on)`
- [ ] 실패 테스트: factor 2 에서 "계란 2개"; loop 꺼짐이면 끝 시간에 seekTo 하지 않고 pauseVideo; 켜짐이면 지금 동작 유지
- [ ] 구현: 레시피 화면(사진, 이름, 채널과 원본 링크, 인분 ±(baseServings 없으면 ½·1·2·3배), 재료 앞 체크 = "있어요", "장보기에 담기"는 체크 안 한 것만, 즐겨찾기, 메뉴의 수정·삭제, "영상에서 자동으로 정리해서 틀릴 수 있어요"). 1 아닌 배수면 "설명 속 분량은 원래 인분 기준이에요". 열 때 viewedAt 저장.
- [ ] 요리 화면: 진행 막대, "5단계 중 2단계", 글자 크기 설정, 화면 켜두기 설정, 반복 설정
- [ ] 설정 화면: 반복, 글자 크기, 화면 켜두기, 버전
- [ ] 통과 → 커밋 `feat: servings, settings and restyled cooking screens`

### Task 6: 장보기 화면과 쿠팡
**Files:** Modify `(tabs)/shopping.tsx`; Create `app/src/shared/coupang.ts`; Test `shared.test.ts`
**Interfaces:** `coupangSearchUrl(name:string): string` → `https://www.coupang.com/np/search?q=` + encodeURIComponent(name.trim())
- [ ] 실패 테스트: "다진 마늘" 인코딩
- [ ] 구현: 줄(체크, 이름, 양, 요리들, "쿠팡에서 보기" → Linking.openURL), 길게 눌러 "집에 있어요", "산 것 지우기", "직접 추가", 빈 화면 안내
- [ ] 통과 → 커밋 `feat: shopping list with Coupang search`

### Task 7: 에뮬레이터 확인과 APK
- [ ] 이전 버전 APK 위에 덮어 설치해 저장한 레시피가 남는지 확인
- [ ] 홈 → 레시피 → 인분 → 담기 → 장보기 → 쿠팡 열림 → 요리(반복 켬/끔) 확인, 화면 캡처를 시안과 비교
- [ ] 새 영상 하나를 가져와 dishName 확인
- [ ] 디버그용 설정 없이 release 빌드, `ttukttak.apk` 교체, 커밋

## 이 계획에 없는 것
서버·하루 제한·음식 이름 유튜브 검색·신고(3단계), 레시피 전체 수정·요리 중 재료 체크·타이머·백업(4단계), 처음 안내·정책 문서·출시(5단계).

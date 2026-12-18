# 냉장고, 후기, 홈 두 칸 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (Native) to implement this plan task-by-task.

**Goal:** 두 칸 홈, 냉장고(가진 재료), 후기 탭, 종류 추정과 검색 수정.
**Architecture:** 계산은 shared/ 의 순수 함수, 저장은 db/ 의 SQLite 표(pantry 재사용, reviews 추가), 화면은 기존 expo-router 구조.
**Tech Stack:** Expo 58, expo-sqlite, jest-expo, @testing-library/react-native
**Spec:** docs/superpowers/specs/2026-12-18-fridge-reviews-design.md

## Global Constraints
- 처음에는 아무 재료도 체크돼 있지 않다.
- 물, 뜨거운 물, 찬물, 끓는 물, 면수, 얼음: 있음/없음·체크 없음, 판단에서 제외.
- 후기는 휴대폰에만 저장: id, videoId, stars 1~5, text, createdAt.
- 색·글꼴은 theme.ts 만. 말투는 짧은 해요체.

## Review Focus
- 냉장고가 비었거나 재료 없는 레시피 → "바로 가능" 이 뜨지 않는다.
- "대파"/"파", "계란"/"달걀", 띄어쓰기 차이 → 같은 재료. 빼면 둘 다 빠진다.
- 검색어가 있으면 종류·즐겨찾기·만들 수 있는 것 거르기와 상관없이 전체에서 찾는다.
- 별점 없이 후기를 저장할 수 없고, 레시피를 지우면 후기도 지운다.
- 옛 DB(reviews 표 없음)에서 올려도 레시피가 남는다.

## Task 1: 계산과 저장 (tests: __tests__/fridge.test.ts)
- [ ] 실패하는 테스트 → 구현 → 통과
- shared/pantry.ts: `key(name): string`, `isWater(name): boolean`, `has(pantry: string[], name): boolean`, `canMake(r: Recipe, pantry: string[]): boolean`, `BASICS: string[]`, `COMMON: string[]`
- db/shopping.ts: `listPantry(db): Promise<string[]>`, setPantry 는 같은 key 를 모두 지운 뒤 넣는다
- db/reviews.ts: `Review`, `addReview(db, videoId, stars, text)`, `listReviews(db, videoId)` 최신순, `deleteReview(db, id)`, `latestStars(db): Promise<Record<string, number>>`; 표는 db/recipes.ts initDb, deleteRecipe 가 함께 지운다
- shared/category.ts categoryOf: 값이 없으면 이름의 덮밥·볶음밥·비빔밥 → 밥
- flow/homeList.ts: 검색어가 있으면 종류·나라 무시, 띄어쓰기 무시, NFC
- flow/addToShopping.ts: `(db, recipe, state?)` 냉장고에 있는 것과 물은 빼고 담는다 (state.have 는 더 쓰지 않는다)

## Task 2: 화면 (tests: __tests__/screens2.test.tsx, 기존 화면 테스트 갱신)
- [ ] 실패하는 테스트 → 구현 → 통과
- RecipeCell: 두 칸 둥근 사진, `stars?: number` "★ 4", `ready?: boolean` "바로 가능"
- 홈: '♡ 즐겨찾기' 탭, `?cookable=1` 이면 만들 수 있는 것만 + 해제 버튼
- app/(tabs)/fridge.tsx 추가, favorites.tsx 삭제, TabBar 와 _layout 갱신
- 레시피: 재료/순서/후기 N 탭, 인분은 탭 아래 줄, 있음/없음, 별점 줄
- components/Reviews.tsx: 별 고르기, 글, "후기 남기기", 길게 눌러 지우기
- 장보기의 "집에 있어요" 안내 문구를 냉장고로 바꾼다

## Task 3: 확인
- [ ] npx jest, npx tsc --noEmit 통과, 전체 검토, 에뮬레이터 화면 확인, APK 빌드

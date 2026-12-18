# 서버 배포 전 점검표

대상 프로젝트는 `ttukttak-recipe-nrqhz` 하나다. 모든 firebase 명령에 `--project ttukttak-recipe-nrqhz` 를 붙인다. 이 PC 의 기본 프로젝트(geosil-47b9a, 거실 앱)에는 어떤 것도 하지 않는다.

## 사용자가 할 일 (콘솔)
1. **Blaze 전환 확인**: Firebase 콘솔의 ttukttak 프로젝트에서 요금제가 Blaze 인지, 예산 알림이 월 1만 원인지.
2. **Firestore 데이터베이스 만들기**: 프로덕션 모드, 위치 `asia-northeast3`(서울). 규칙은 배포할 `firestore.rules`(모두 막음)로 덮인다.
3. **익명 로그인 켜기**: Authentication → 로그인 방법 → 익명.
4. **Gemini 키**: 결제 계정이 연결된 프로젝트에서 발급(무료 키는 입력·출력이 제품 개선에 쓰인다).
5. **YouTube Data API v3 켜고 키 발급**: 키는 API 제한을 YouTube Data API v3 로만 건다. 검색과 영상 길이 확인(분석 전)에 쓴다.
6. **비밀키 등록** (값은 사용자가 직접 입력):
   - `firebase functions:secrets:set GEMINI_API_KEY --project ttukttak-recipe-nrqhz`
   - `firebase functions:secrets:set YOUTUBE_API_KEY --project ttukttak-recipe-nrqhz`
7. **App Check**: 디버그 토큰이 콘솔에 등록돼 있는지(직접 설치한 APK 용). 함수는 App Check 를 요구한다. 디버그 토큰은 APK 안에 들어 있으므로 그 APK 는 나누지 않고, 스토어에 올리는 빌드에서는 토큰을 빼고 Play Integrity 로 바꾼다.

## 비용 실측 (Claude 가 대신 돌릴 수 있음)
`GEMINI_API_KEY=... npx tsx scripts/cost-probe.ts <videoId> ...` 를 짧은 요리 영상 2~3개로 돌린다. 평균 어림 비용과 콘솔 청구를 대조해 `src/config.ts` 의 `price` 와 `dailyCapKrw` 를 확정하고 아래에 적는다.

| 날짜 | 영상 | 입력 토큰 | 출력 토큰 | 어림(원) | 콘솔 청구와 차이 |
|---|---|---|---|---|---|
| 2026-12-18 | XsBHlOS9f1E (2분) | 11138 | 905 | 8.4 | AI Studio 크레딧 감소로 확인 필요 |
| 2026-12-18 | TxTv8_e2otE (5분) | 30331 | 1493 | 19.2 | |
| 2026-12-18 | qRa49obXGQE (12분) | 68739 | 1991 | 38.4 | |

- 확인할 것: 유튜브 영상의 소리가 오디오 토큰으로 더 비싸게 청구되는지(`promptTokensDetails` 의 modality 별 토큰과 청구서를 대조). 다르면 `config.price` 를 입력 종류별로 나눈다.
- `reserveKrw`(분석 시작 때 미리 잡는 비용)는 평균보다 약간 크게 정한다. 하루 한도 ÷ reserveKrw 가 하루에 동시에 시작할 수 있는 분석 수의 상한이다.

확정한 값: `dailyCapKrw` = 1000원(월 한도의 1/10), `reserveKrw` = 100원, `price` 는 그대로(입력 $0.30, 출력 $2.50 / 100만 토큰, 환율 1500). 미디어 해상도를 낮춤(MEDIA_RESOLUTION_LOW)으로 영상 1분당 약 5천 토큰.

## 배포 (사용자 승인 후)
```
cd functions && npm run build
firebase deploy --only functions,firestore:rules --project ttukttak-recipe-nrqhz
```
승인 전에는 `firebase emulators:start --only functions,firestore --project ttukttak-recipe-nrqhz` 로 로컬에서만 확인한다.

## 배포 뒤 끝에서 끝까지 확인
1. 앱(새 빌드)에서 링크 하나를 가져온다 → 레시피가 열리고 Firestore 의 videos 에 문서가 생긴다.
2. 같은 링크를 다시 가져온다(다른 설치본이나 레시피 삭제 후) → AI 비용이 늘지 않는다(spend 문서 변화 없음).
3. 하루 4번째 새 영상 → "오늘은 새 요리를 3개까지…" 안내.
4. 신고와 검색은 화면이 생기기 전이라 `firebase functions:shell` 이나 콘솔에서 호출해 본다.

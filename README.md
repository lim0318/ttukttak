# 뚝딱

유튜브 요리 영상을 공유하면 재료와 단계를 정리하고, 단계별 구간을 반복 재생하는 앱.

## 테스트
`cd app && npm test` · `cd server && npm test`

## 환경 변수
- `server/.dev.vars`: `GEMINI_API_KEY`
- `app/.env`: `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_APP_TOKEN`, (선택) `EXPO_PUBLIC_SAMPLES=1`

## 안드로이드 빌드 (Windows)
경로가 길면 네이티브 빌드가 실패한다. `app`을 짧은 경로(예: `C:\tt`)에 복사해 빌드한다.

    npm ci
    npx expo prebuild -p android
    # android/app/build.gradle 의 android { } 안에 추가
    #   externalNativeBuild.cmake.buildStagingDirectory = new File("C:/tt/.cx/a")
    #   defaultConfig.externalNativeBuild.cmake.arguments "-DCMAKE_OBJECT_PATH_MAX=128"
    # android/build.gradle 끝에 com.android.library 모듈의 buildStagingDirectory 도 C:/tt/.cx/<모듈> 로 지정
    cd android && ./gradlew assembleRelease

## 아이폰 (Mac)
    cd app && npm ci && npx expo run:ios --device
Apple 개발자 계정으로 서명한다.

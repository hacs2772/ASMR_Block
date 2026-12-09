# 휴대폰 알림 켜기 (서버 푸시)

알림함 소식(블록 승인·돌려보냄, 누가 내 블록을 담음, 팔로우한 크리에이터의 새 블록, 요청한 소리에 답이 옴, 코인 받음)을
**휴대폰 알림으로도** 보내요. 잠자는 앱이라 **소리·진동 없이** 조용히 떠요.

- 앱: 오른쪽 위 종 → 알림 화면 맨 위 **"휴대폰으로도 받기"** 스위치 (켠 사람만)
- 위에서 고른 종류별 끄기(검수 결과·담김 소식·요청·팔로우)를 그대로 따름 (끈 소식은 알림함에도 안 생겨서 휴대폰에도 안 감)
- 담김 소식이 여러 번 묶이면 처음 한 번만, 30분 넘게 밀린 소식은 보내지 않음
- 알림을 누르면 알림함에서 누른 것과 같은 화면 + 읽음 표시
- 웹사이트에는 없어요 (웹은 서비스 워커를 쓰지 않아서)

## 언제부터 되나요?

**설치용 앱(EAS 빌드)** 에서만 돼요. Expo Go와 웹 미리보기에서는 스위치가 꺼진 채로 "설치용 앱에서 켤 수 있어요"가 보여요.
서버는 이미 준비돼 있어요 (키 없이도 Expo 푸시 서버로 보냄).

### 안드로이드 (APK·플레이 스토어)

안드로이드 알림은 구글 **Firebase(FCM)** 를 거쳐요. 무료예요. 한 번만 해 두면 돼요.

1. <https://console.firebase.google.com> → 프로젝트 만들기 (이름 `asmrblock`, 애널리틱스는 꺼도 됨)
2. 안드로이드 앱 추가 → 패키지 이름 `com.asmrblock.app` → **`google-services.json`** 받기
3. 받은 파일을 `asmr-block/mobile/google-services.json`에 넣고, `mobile/app.json`의 `"android"` 안에 한 줄:
   ```json
   "googleServicesFile": "./google-services.json"
   ```
   (이 파일은 앱 안에 들어가는 공개 설정이라 저장소에 올려도 괜찮아요)
4. Firebase → 프로젝트 설정 → 서비스 계정 → **새 비공개 키 생성**(JSON) → 이 파일은 비밀이에요
5. 명령 창에서 Expo에 그 키를 맡기기:
   ```bash
   cd asmr-block/mobile && eas credentials
   ```
   → Android → production(또는 preview) → **Google Service Account → Push Notifications (FCM V1)** → 4번 JSON 파일 고르기
6. 다시 빌드 (`eas build -p android --profile preview`) → 설치 → 알림 화면에서 켜기

### 아이폰 (TestFlight·앱스토어)

애플 개발자 계정이 있으면 `eas build -p ios`가 **푸시 키를 저절로 만들어 줘요** ("Set up Push Notifications?"에 Yes).
`app.json`의 알림 설정은 이미 `enableRemoteNotifications: true`, `mode: production`으로 맞춰 뒀어요.

### `app.json`의 `extra.eas.projectId`

설치용 앱이 알림 주소(푸시 토큰)를 받으려면 EAS 프로젝트 번호가 필요해요. 첫 `eas build` 때 저절로 `app.json`에 들어가니
**그 변경을 저장소에 올려 주세요** (README "안드로이드 앱 설치 파일(APK) 만들기"와 같은 이야기).

## (선택) 푸시 보안 켜기

Expo 계정 → Access Tokens → "Enhanced Security for Push Notifications"를 켜면, 우리 서버만 알림을 보낼 수 있어요.
켰다면 토큰을 만들어 공개 서버 PC의 `asmr-block/.env.public` 맨 아래에:
```
EXPO_ACCESS_TOKEN=여기에_토큰
```
→ `start-public.bat` 다시 실행. 켜지 않았다면 이 줄은 필요 없어요.

## 잘 되는지 보기

1. 설치용 앱으로 로그인 → 종 → "휴대폰으로도 받기" 켜기 (처음이면 알림 허락 창)
2. 웹 관리자 페이지에서 그 계정이 올린 블록을 승인 (또는 다른 계정으로 그 사람 블록 담기)
3. 15초 안에 휴대폰에 "ASMR Block · 블록이 승인됐어요…" 알림 → 누르면 그 블록 화면

안 오면: 휴대폰 설정에서 ASMR Block 알림이 허락돼 있는지, 안드로이드는 위 FCM 키를 맡겼는지 확인해 주세요.
서버 기록(`docker compose … logs backend`)에 "Expo 푸시"가 들어간 줄이 있으면 그 내용을 알려 주세요.

## 개발자 메모

- 서버 `push` 패키지: `PUT/DELETE /api/v1/me/push-token`, `PushService.sendPending()`이 15초마다(`app.push.interval`) `notification.pushed_at IS NULL`을 `FOR UPDATE SKIP LOCKED`로 잡아 보냄 → `DeviceNotRegistered`면 토큰 지움. 검사 `PushApiTest`(가짜 Expo 서버)
- 앱: `lib/push.ts`(계산, jest `push.test.ts`) · `lib/pushNotice.ts`(켜기·끄기·누르기, 켠 사람만 `expo-notifications`를 불러옴) · 알림 화면 `PhoneRow`. 로그아웃 전에 이 기기 토큰을 서버에서 지움

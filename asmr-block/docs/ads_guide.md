# 앱 광고 켜기 (구글 AdMob)

지금은 **꺼져 있어요** (`ADS_ENABLED=false`). 꺼져 있으면 앱 홈 맨 아래 "광고" 자리에 우리 안내 카드(블록 판매해 보기 · 무료 블록)만 보여요.
서버와 앱은 **이미 다 만들어 뒀어요**. AdMob 계정을 만들고 id를 넣은 뒤 앱을 새로 빌드하면 돼요.

## 어떻게 보이나요?

- 광고는 **앱 홈 맨 아래 "광고" 자리 하나만**이에요. 듣는 화면·플레이어·편집기에는 넣지 않아요 (잠들려는 사람을 방해하지 않게)
- 구글 광고가 뜨기 전이나 못 띄우면(채울 광고 없음 · 동의 안 함 · 인터넷 끊김) 우리 안내 카드가 그대로 보여요
- 처음 광고를 띄울 때 유럽·영국 등에서는 **구글 동의 창**이 먼저 나와요 (구글 UMP). 아이폰은 AdMob에서 "IDFA 안내 메시지"를 만들어 두면 그 뒤에 **"추적 허용" 창**이 나와요. 허락하지 않아도 광고는 나오고(맞춤 광고가 아닐 뿐), 앱은 똑같이 써요
- 동의를 다시 고칠 수 있어야 하는 곳(유럽 등)에서는 앱 도움말에 **"광고 개인정보 설정"** 버튼이 보여요
- 광고 수준은 **PG까지**로 막아 뒀어요 (성인 광고 안 나옴)
- **Expo Go · 웹 미리보기 · 웹사이트에는 광고가 없어요.** 설치용 앱(EAS 빌드)에서만 나와요
- 개발 중이거나 서버가 시험 모드(`ADS_TEST=true`)면 구글 **시험 광고**만 나와요. 내 광고를 내가 누르면 AdMob 계정이 막힐 수 있어서예요

## 켜는 순서

1. **AdMob 가입**: https://admob.google.com (구글 계정) → 결제 정보(수익 받을 계좌 · 세금 정보)
2. **앱 추가**: 안드로이드 · iOS를 따로 추가해요. 아직 스토어에 없으면 "게시되지 않은 앱"으로 추가하고, 스토어에 올린 뒤 연결해요
3. **광고 단위 만들기**: 앱마다 "배너" 하나씩 → 광고 단위 id `ca-app-pub-숫자/숫자` (가운데가 `/`)
4. **앱 id 넣기**: 앱마다 앱 id `ca-app-pub-숫자~숫자` (가운데가 물결표 `~`) → `mobile/app.json`의 `react-native-google-mobile-ads` 칸
   ```json
   ["react-native-google-mobile-ads", {
     "androidAppId": "ca-app-pub-내번호~안드로이드앱번호",
     "iosAppId": "ca-app-pub-내번호~아이폰앱번호",
     ...
   }]
   ```
   지금 들어 있는 건 구글이 공개한 **시험용 앱 id**예요
5. **광고 ID 권한 풀기**: `mobile/app.json`의 `android.blockedPermissions`에서 `com.google.android.gms.permission.AD_ID` 줄을 지워요. 광고를 안 쓰는 동안은 스토어 답이 간단하게 막아 뒀어요 (안 지우면 맞춤 광고가 덜 나와서 수익이 줄어요)
6. **동의 창 만들기**: AdMob → "개인정보 보호 및 메시지"
   - "유럽 규정" 메시지(GDPR 동의 창) 만들고 게시
   - iOS는 "IDFA 안내 메시지"도 만들고 게시 (추적 허용 창 앞에 나오는 설명)
7. **app-ads.txt**: AdMob → 설정 → 게시자 id `pub-숫자` → 아래 8번의 `ADS_PUBLISHER_ID`에 넣으면 `https://asmrblock.com/app-ads.txt`가 저절로 생겨요. 스토어 등록 정보의 개발자 웹사이트가 `https://asmrblock.com`이어야 AdMob이 찾아요
8. **공개 서버 설정**: `asmr-block/.env.public`에 아래를 넣고 `start-public.bat` 재시작
   ```
   ADS_ENABLED=true
   ADS_TEST=true
   ADS_ANDROID_BANNER=ca-app-pub-내번호/안드로이드배너번호
   ADS_IOS_BANNER=ca-app-pub-내번호/아이폰배너번호
   ADS_PUBLISHER_ID=pub-내번호
   ```
9. **앱 새로 빌드**: `eas build -p android --profile production` (아이폰도) → 설치해서 홈 맨 아래에 **시험 광고**가 뜨는지 확인
10. **진짜 광고로**: `.env.public`에서 `ADS_TEST=false` → 재시작. 앱을 다시 빌드할 필요 없어요 (앱을 다시 켜면 바뀜)
11. **스토어 답 고치기**: `docs/store/console_answers.md`의 "광고를 켤 때" (광고 있음 · 광고 ID · 데이터 보안 · 아이폰 추적)

## 끄기

`.env.public`에서 `ADS_ENABLED=false` → 재시작. 앱 업데이트 없이, 앱을 다시 켜면 우리 안내 카드로 돌아가요.

## 확인하는 법

- `https://asmrblock.com/api/v1/ads/config` → `"enabled":true` · `"test":false` · 배너 id 둘
- `https://asmrblock.com/app-ads.txt` → `google.com, pub-내번호, DIRECT, f08c47fec0942fa0`
- 진짜 광고인데 배너 id 모양이 틀렸으면 서버 로그에 경고가 남고, 그 휴대폰에는 우리 안내만 보여요 (서버는 멈추지 않아요)

## 꼭 지킬 것

- **내 광고를 내가 누르지 않기** (계정이 막힐 수 있어요). 내 휴대폰은 AdMob → 설정 → "시험 기기"에 추가해 두면 안전해요
- 광고를 블록·버튼처럼 꾸미거나, 실수로 누르기 쉬운 곳(재생 버튼 옆 등)에 두지 않기 (구글 정책)
- 듣는 화면에는 광고를 넣지 않기 (잠들기 전에 쓰는 앱이라)

## 어디에 만들어 뒀나요? (개발자용)

- 서버: `ads` 패키지 (`GET /api/v1/ads/config`, `GET /app-ads.txt`), 설정 `app.ads.*` (`application.yml`)
- 앱: 홈 광고 자리 `components/AdSlot.tsx` → 구글 배너 `components/ads/AdMobBanner.tsx`, 동의·시작 `lib/adMob.ts` (웹은 `lib/adMob.web.ts`), 고르는 규칙 `lib/ads.ts` (jest `__tests__/ads.test.ts`)
- 라이브러리: `react-native-google-mobile-ads` (Expo 설정 `app.json`, 아이폰 추적 허용 문구는 `app.json`과 `mobile/locales/*.json`)
- 웹 nginx `/app-ads.txt` → 백엔드

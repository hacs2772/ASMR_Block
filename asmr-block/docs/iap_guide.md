# 코인 충전 열기 (인앱결제)

지금은 **닫혀 있어요** (`IAP_ENABLED=false`). 닫혀 있으면 앱에 충전 버튼이 아예 안 보이고 "코인 충전은 앱 출시 때 열려요"가 보여요.
서버와 앱은 **이미 다 만들어 뒀어요**. 스토어에 상품을 만들고 키 두 개를 넣은 뒤 켜기만 하면 돼요.

## 어떻게 동작하나요?

1. 앱 "내 코인" 화면에 충전 상품(100 · 300 · 1000코인)과 스토어 가격이 보임
2. "충전"을 누르면 구글 플레이·App Store 결제 창 → 사용자가 결제
3. 앱이 결제 확인 번호를 우리 서버로 보냄 → **서버가 구글·애플 서버에 직접 물어 진짜 결제인지 확인** → 충전 코인이 들어감
4. 그 뒤에야 앱이 결제를 마무리(소모)함 → 같은 상품을 또 살 수 있음

- 같은 결제는 한 번만 들어가요 (다른 계정이 같은 결제를 쓰려 하면 막음)
- 앱이 결제 뒤 꺼졌거나 서버가 잠시 안 됐으면, 다음에 "내 코인"을 열 때 다시 보내요. 끝내 확인이 안 되면 **스토어가 3일 안에 저절로 환불**해요 (구글 기준)
- 충전 코인으로 산 블록은 크리에이터 정산 대상이에요 (내 몫 70%, 관리자 페이지 코인 탭)
- **스토어에서 환불되면 그 결제로 들어간 코인이 저절로 빠져요** (아래 "환불되면")
- 웹사이트에서는 충전하지 않아요 (스토어 규칙). 웹 "내 코인"에는 "휴대폰 앱에서 충전" 안내만

## 상품과 코인 수

`backend/src/main/resources/application.yml`의 `app.iap.packs`:

| 상품 id (스토어에 똑같이 만들기) | 들어가는 코인 | 스토어 가격 예시 |
|---|---|---|
| `coins_100` | 100 | 1,200원 |
| `coins_300` | 330 (10% 더) | 3,500원 |
| `coins_1000` | 1,150 (15% 더) | 11,000원 |

가격은 스토어 콘솔에서 정해요 (스토어 수수료 15~30%를 생각해서). 앱은 스토어가 알려 주는 가격을 그대로 보여 줘요.
상품을 바꾸려면 yml을 고치고 같은 id로 스토어에 만들어 주세요.

## 켜는 순서 (돈 관련이라 직접 해 주세요)

**먼저 할 것**: 사업자 등록 · 판매자(결제) 계정 · 개인정보 처리방침과 이용약관의 "코인·유료 블록" 고치기 (지금은 "아직 결제 기능은 없어요"라고 적혀 있어요. "스토어에서 환불받으면 그 결제로 충전한 코인을 빼고, 이미 썼으면 갚을 코인으로 남아 다음 코인으로 먼저 갚아요"도 같이 적기).
스토어 심사의 "디지털 상품 구매" 답도 **예**로 바꿔요 (`docs/store/console_answers.md`).

### 1) 구글 플레이

1. 플레이 콘솔 → 앱 → **수익 창출 → 인앱 상품** → 위 표의 id로 **관리형(소모성) 상품** 3개 만들고 활성화
   (인앱 상품은 결제 기능이 든 앱을 한 번 올린 뒤에 만들 수 있어요. 지금 앱에는 이미 결제 모듈 `expo-iap`이 들어 있어요)
2. 구글 클라우드 콘솔에서 **서비스 계정** 만들기 → 키 추가 → JSON 받기
   (Firebase 휴대폰 알림에서 만든 프로젝트를 써도 돼요. "Google Play Android Developer API"를 사용 설정)
3. 플레이 콘솔 → **사용자 및 권한** → 2번 서비스 계정 이메일을 초대 → 권한 **"재무 데이터 보기"·"주문 및 구독 관리"**
4. 받은 JSON을 공개 서버 PC의 `asmr-block/secrets/google-play.json`에 넣기 (**저장소에 올라가지 않는 폴더**예요)
5. 테스트: 플레이 콘솔 → 설정 → **라이선스 테스트**에 내 구글 계정을 넣으면 진짜 돈이 안 나가요 (코인 내역에 `Google Play · test`)

### 2) App Store (애플 개발자 계정이 생긴 뒤)

1. App Store Connect → 앱 → **앱 내 구입** → 위 표의 id로 **소모성** 3개 만들기
2. **사용자 및 액세스 → 통합 → 앱 내 구입** → 키 만들기 → **.p8 파일 받기 (한 번만 받을 수 있어요)**, 키 ID와 위쪽 **Issuer ID** 적어 두기
3. .p8 파일을 공개 서버 PC의 `asmr-block/secrets/apple-iap.p8`에 넣기
4. 테스트: 샌드박스 테스트 계정으로 TestFlight 앱에서 사면 서버가 저절로 샌드박스에서 확인해요 (코인 내역에 `App Store · test`)

### 3) 서버 켜기

공개 서버 PC의 `asmr-block/.env.public` 맨 아래에 (가진 스토어만):
```
IAP_ENABLED=true
IAP_GOOGLE_KEY_FILE=/run/secrets/asmrblock/google-play.json
IAP_APPLE_ISSUER_ID=여기에_Issuer_ID
IAP_APPLE_KEY_ID=여기에_키_ID
IAP_APPLE_KEY_FILE=/run/secrets/asmrblock/apple-iap.p8
```
→ `start-public.bat` 다시 실행. 키가 있는 스토어에서만 충전 버튼이 보여요 (구글만 넣으면 안드로이드만).

**애플만 하나 더**: App Store Connect → 앱 → **앱 정보 → App Store 서버 알림** → **운영 서버 URL**과 **샌드박스 서버 URL** 둘 다
`https://asmrblock.com/api/v1/iap/apple/notifications` 넣고 **버전 2** 고르기. 환불 소식을 애플이 여기로 알려 줘요.

끄려면 `IAP_ENABLED=false`로 바꾸고 다시 실행하면 돼요. 이미 들어간 코인은 그대로예요.

## 잘 되는지 보기

1. 라이선스 테스트 계정(안드로이드)으로 앱 설치 → 로그인 → 내 정보 → 내 코인 → 코인 내역 화면 → "코인 충전"
2. 100코인 "충전" → 테스트 결제 → "100코인이 들어왔어요"
3. 코인 내역 맨 위 "충전 +100 · Google Play · test"

안 되면 서버 기록(`docker compose … logs backend`)에서 "구글 플레이" 또는 "App Store"가 들어간 줄을 알려 주세요.
흔한 이유: 서비스 계정 권한을 준 지 얼마 안 됨(최대 하루 걸려요) · 상품이 활성화 안 됨 · 패키지 이름이 `com.asmrblock.app`이 아님.

## 환불되면

사용자가 스토어에 환불을 받으면 (구글은 플레이 콘솔·구글 고객센터, 애플은 "문제 신고") **그 결제로 충전한 코인이 저절로 빠져요**.

- **구글**: 서버가 **한 시간마다** 구글에 "최근 30일 환불된 결제" 목록을 물어봐요 (서비스 계정의 "재무 데이터 보기" 권한이 필요해요, 위 1-3번). 관리자 페이지 코인 탭 맨 아래 **"구글 플레이 환불 지금 확인"** 으로 바로 확인도 돼요
- **애플**: 애플이 서버로 알려 주면(위 "App Store 서버 알림") 서버가 **애플에 다시 물어서** 정말 환불됐을 때만 코인을 빼요 (가짜 알림은 무시)
- 남은 코인에서 먼저 빼요 (충전 코인 → 받은 코인). **이미 써 버렸으면 "갚을 코인"** 으로 남아요. 그 사람이 다음에 받거나 충전하는 코인으로 먼저 갚아요 (코인 내역 "갚은 코인"). 갚을 코인이 남아 있으면 지금 코인이 0이라 유료 블록을 못 사요
- 환불된 코인으로 산 블록의 **크리에이터 몫도 빠져요** (아직 정산 안 한 것만, 블록은 그 사람 블록함에 그대로). 이미 정산(송금)한 몫은 저절로 못 빼서 서버 기록에 "이미 정산한 구매" 줄로 남아요
- 사용자에게 알림 "스토어에서 환불된 결제라 코인 N개가 빠졌어요", 관리자 페이지 코인 탭에서 사람마다 "갚을 N"
- 같은 결제는 한 번만 빠져요

## 아직 안 한 것

- 구독
- 애플이 환불을 되돌린 경우(REFUND_REVERSED)는 저절로 안 돌려줘요. 서버 기록을 보고 관리자 페이지 코인 탭에서 직접 주기

## 개발자 메모

- 서버 `iap` 패키지: `GET /api/v1/coins/packs`(로그인 없이) · `POST /api/v1/me/coins/charge` → `GooglePlayVerifier`(서비스 계정 RS256 JWT → 접근 토큰 → `purchases.products.get`, `purchaseState` 0만) · `AppStoreVerifier`(ES256 JWT → `GET /inApps/v1/transactions/{id}`, 없으면 샌드박스, 번들·상품·환불 확인) → `CoinService.charge`(영수증 번호 `google:주문번호`·`apple:거래번호` UNIQUE). 검사 `IapApiTest`(가짜 구글·애플 서버가 서명까지 진짜로 확인) · `IapClosedApiTest`
- 환불(V31): `iap/IapRefundService` — 구글 `GooglePlayVerifier.voidedPurchases()`(`purchases.voidedpurchases.list`, 한 쪽 1000개·20쪽까지, `@Scheduled` `app.iap.refund-check-interval` 기본 1시간) · 애플 `POST /api/v1/iap/apple/notifications`(로그인 없이, `REFUND`·`REVOKE`만, 우리가 충전한 거래일 때만 `AppStoreVerifier.revoked()`로 `revocationDate` 확인) · 관리자 `POST /api/v1/admin/iap/refunds/check` → `CoinService.refundCharge`(내역 `REFUND` external_id `refund:충전 내역 id`로 한 번만, `users.coin_debt` 갚을 코인 · `block_purchase.refunded_coins`·`creator_share` 줄임, 들어오는 코인은 `repayDebt` → 내역 `DEBT`) + 알림 `COIN_REFUNDED`. 검사 `IapRefundApiTest`
- 앱: `lib/coinStore.ts`(expo-iap를 충전이 열렸을 때만 불러옴, 서버가 충전한 뒤에만 `finishTransaction(isConsumable)`, "내 코인"을 열 때 `getAvailablePurchases`로 못 끝낸 결제를 다시 보냄) · `components/coin/ChargePacks.tsx` · 계산 `lib/coins.ts`(`storeOpen`·`chargeBody`, jest)

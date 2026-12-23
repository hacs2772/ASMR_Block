# ASMR Block - 데이터베이스 명세서

> 최종 수정일: 2026-12-23 / PostgreSQL 16
>
> 실제 테이블 정의는 `backend/src/main/resources/db/migration/` 의 V1 ~ V34 가 기준입니다.
> (V2: 블록 타임라인 - 반복·시작 시각·믹스 트랙, 카테고리 트리, 완성본 진행률 / V3: 블록 상점·내 블록함, 유료 맛보기, 얼마나 들을까요 / V4: 소분류 아이콘 / V5: 트리거 중심 분류(code), 말소리, 녹음한 곳 / V6: 조합 담기 — 복사본의 원본 / V7: 블록 꾸미기(사진·스티커) + 영상 블록 / V8: 스티커 테이블(관리자 페이지에서 추가), 검수 메모 / V9: 의견 보내기 / V10: 베타 지표 — 쓴 날, 오래 들음 / V11: 블록 상점에 보이는지 `block.is_listed` / V12: 완성본을 마지막으로 쓴 때 `audio_render.last_used_at` / V13: 신고·숨기기 / V14: 알림함 / V15: 영어 이름 `*_en` — 트리거·스티커·블록·조합 / V16: 코인 — 지갑·내역·블록 구매·정산 / V17: AI 사용 기록 — 오늘 밤 조합 / V18: 잠 기록 / V19: 찾아보기 색인 — 블록 기준·조합 지울 때 / V20: 크리에이터 숨기기(사용자 차단) / V21: 스티커 25개 더 — 유튜브 인기 ASMR·트리거 설문에서 고름 / V22: 트리거 소분류 22개 더 + 소리 느낌 태그 코드·영어 이름·12개 더 / V23: 듣고 싶은 소리 요청판 / V24: 환영 코인·친구 초대 / V25: 블록 찜 / V26: 팔로우·팅글 왔어요·팅글 찾기 / V27: 웹·앱 오류 기록 / V28: 크리에이터 소개 / V29: 블록마다 소리 위치·크기 / V30: 휴대폰 알림 / V31: 스토어 환불 / V32: 코인 패스 구독 / V33: 앱 버전 안내 / V34: 로그인 토큰 여유 시간)
> 서버가 시작될 때 Flyway가 자동 적용합니다. **테이블을 바꿀 때는 `V35__설명.sql` 처럼 새 파일을 추가**하세요 (기존 파일 수정 금지).
> 개발용 샘플 데이터는 `db/seed/R__dev_seed.sql` (dev/test 환경에서만 실행).

---

## ERD 요약

```
users ─┬─ refresh_token (1:N)          로그인 유지 토큰
       ├─ user_block (N:M) ── block    내 블록함 (상점에서 담은 블록)
       ├─ play_log (1:N)               재생 기록
       ├─ block (1:N, 업로더)
       │    ├─ block_tag (N:M) ── sound_tag
       │    └─ sound_category (N:1)
       └─ playlist (1:N)               = 블록 두 줄 타임라인
            └─ playlist_layer (1:2)    = 트랙 (MAIN / MIX)
                 └─ playlist_block (1:N) ──→ block (N:1)

audio_render                           완성본 (구성 해시로 재사용, 플레이리스트와 직접 연결 X)
```

---

## users (회원)

| 컬럼 | 타입 | 설명 |
|------|------|------|
| id | BIGSERIAL PK | |
| email | VARCHAR(255) UNIQUE | 로그인 ID (소문자로 저장) |
| password | VARCHAR(255) | BCrypt 해시 |
| nickname | VARCHAR(50) | |
| profile_image | VARCHAR(500) | |
| language | VARCHAR(5) | ko, en, ja, zh (기본 ko) |
| role | VARCHAR(20) | `USER` / `ADMIN` |
| is_active | BOOLEAN | 탈퇴 시 false + 이메일·닉네임 익명화 |
| created_at, updated_at | TIMESTAMP | updated_at은 트리거로 자동 갱신 |

## refresh_token

| 컬럼 | 타입 | 설명 |
|------|------|------|
| id | BIGSERIAL PK | |
| user_id | BIGINT FK → users (CASCADE) | |
| token_hash | VARCHAR(64) UNIQUE | 토큰 원문이 아니라 SHA-256 해시 |
| expires_at | TIMESTAMP | 발급 후 14일 |
| revoked_at | TIMESTAMP | 사용/로그아웃/탈취 감지/탈퇴 시 기록 |
| rotated_at | TIMESTAMP | 갱신으로 새 토큰으로 바뀐 시각 (V34, 로그아웃·모두 폐기면 NULL). 1분 안의 재사용은 받아 줌. 기한이 하루 넘게 지난 줄은 매일 새벽 4:45(한국)에 지움 |

## sound_category / sound_tag

| 테이블 | 주요 컬럼 | 기본 데이터 (운영 DB에도 들어감) |
|------|------|------|
| sound_category | name, **code**(V5, `tap` / `tap.tapping`), color(HEX), icon(앱 아이콘 이름, 소분류마다), sort_order, is_active, **parent_id**(대분류면 NULL), description, **name_en**(30자)·**description_en**(120자) (V15, 영어 화면 — 비면 name) | V5부터 대분류 = **트리거 묶음 10개** (탭핑·타건 · 스크래칭·브러싱 · 바스락 · 귓속말·입소리 · 슬라임·왁스 · 커팅·부수기 · 빗소리·물 · 자연·바람 · 거리·장소 · 노이즈·명상) + 소분류 28개(V22에서 22개 더 → 50개). 옛 분류 행은 지우지 않고 이름·부모만 바꿔 블록 연결 유지. **V8부터 관리자 페이지에서 추가·고치기·숨기기(is_active)·순서(sort_order)** |
| sound_tag | code(UNIQUE, V22), name, name_en(V22), sort_order, is_active | **소리 느낌 태그** 18개: 부드러운·촉촉한(옛 습한)·바삭한·날카로운·둔탁한·묵직한·끈적한·몽글몽글·느린·빠른·리드미컬한·강한·울림·먹먹한·귀 가까이·양쪽 귀·잠 오는·집중용. 관리자가 추가하면 code = `t` + id. 지우지 않고 숨김 |

## block (ASMR 블록)

| 컬럼 | 타입 | 설명 |
|------|------|------|
| id | BIGSERIAL PK | |
| title / description | VARCHAR(100) / TEXT | |
| file_key | VARCHAR(500) | 서비스용 음원 키 (44.1kHz 스테레오, -24 LUFS MP3). API가 URL로 바꿔 응답 |
| master_file_key | VARCHAR(500) | 업로드 원본 키 (나중에 더 좋은 품질로 재변환용) |
| thumbnail_key | VARCHAR(500) | |
| duration | INTEGER | 초 |
| price | INTEGER | **코인**, 0 = 무료 |
| preview_key | VARCHAR(500) | 유료 블록 맛보기(앞 30초) 키 `previews/{id}-30s.mp3` (V3) |
| talk_type | VARCHAR(10) | 말소리 `NONE`(노토킹) / `WHISPER`(속삭임) / `TALK`(말하기) (V5) |
| recorded_place | VARCHAR(60) | 녹음한 곳 (선택, 예: 도쿄 신주쿠역 앞) (V5) |
| thumbnail_key | VARCHAR(500) | **유리 블록 안의 사진** (V7부터 크리에이터가 올림, 가로 640px jpg) |
| stickers / sticker_pattern | VARCHAR | 겉면 스티커 코드 최대 3개(쉼표) + 무늬 `dots`·`lines`·`none` (V7). **지금 웹·앱 화면에는 보이지 않음** (유리 블록 디자인은 사진만, 되돌릴 수 있게 칸은 남겨 둠) |
| video_key | VARCHAR(500) | 같이 보는 영상 (V7, 480p · 소리 없음 mp4) |
| review_note | VARCHAR(200) | 관리자가 돌려보낸 이유 (V8, `REJECTED`일 때만, 판매자에게 보임) |
| category_id | FK → sound_category | |
| uploader_id | FK → users | |
| license | VARCHAR(30) | `CC0` / `CC_BY`(출처 표기 필요) / `OWN`(직접 녹음) / `CREATOR` |
| source_url / attribution | VARCHAR | 출처 URL / 출처 표기 문구 |
| play_count | INTEGER | 30분 내 중복 제외 |
| status | VARCHAR(20) | `PENDING` → `APPROVED` / `REJECTED` (승인된 것만 공개) |
| is_active | BOOLEAN | **블록은 삭제하지 않고 비활성화** (남의 플레이리스트가 깨지지 않도록) |
| title_en / description_en / recorded_place_en | VARCHAR(100) / TEXT / VARCHAR(60) | 영어 화면에 보이는 제목·소개·녹음한 곳 (V15, 지금은 샘플 블록만, 비면 원래 글) |

## sticker (블록 겉면 스티커, V8 — 지금 화면에는 안 씀)
관리자 페이지에서 추가·숨김·순서 변경. 앱·웹은 `GET /stickers`로 받아 그림 (앱 업데이트 필요 없음)

| 컬럼 | 타입 | 설명 |
|------|------|------|
| code | VARCHAR(20) PK | 스티커 코드 (기본 41개 = V8 16개 `flagjp` 등 + V21 25개 `scissors`·`honey` 등, 관리자가 추가하면 `s` + 6자 자동). `block.stickers`에 쉼표로 저장 |
| name | VARCHAR(20) | 판매 화면에 보이는 이름 |
| svg | TEXT | SVG 그림 (검사 후 저장) — `svg`나 `image_key` 중 하나는 꼭 (CHECK) |
| image_key | VARCHAR(500) | PNG 그림 파일 키 (`stickers/xxx.png`, 256px) |
| sort_order | INTEGER | 고르기 화면 순서 |
| is_active | BOOLEAN | 숨기면 FALSE: 새로 못 고르지만 이미 붙인 블록에는 그대로 그림 |
| name_en | VARCHAR(20) | 영어 이름 (V15, 비면 앱·웹 사전 → name) |

## feedback (의견 보내기, V9)
웹·앱의 "의견 보내기". 관리자 페이지 > 의견에서 봄

| 컬럼 | 타입 | 설명 |
|------|------|------|
| user_id | BIGINT NULL | 보낸 사람 (로그인 안 했으면 NULL, 탈퇴하면 NULL) |
| message | VARCHAR(2000) | 의견 |
| contact | VARCHAR(100) | 답장 받을 곳 (선택) |
| page / client | VARCHAR | 보낸 화면 (`/create`) / `web`·`app` |
| is_done | BOOLEAN | 관리자가 확인함 |

## notification (알림함, V14)
크리에이터에게 검수 결과·담김 소식. `users.notify_review`·`notify_collect`(V14, 기본 TRUE)를 끄면 그 종류는 만들지 않음

| 컬럼 | 타입 | 설명 |
|------|------|------|
| user_id | FK → users (CASCADE) | 받는 사람 |
| type | VARCHAR(30) | `BLOCK_APPROVED` · `BLOCK_REJECTED` · `BLOCK_COLLECTED` · `COMBO_COLLECTED` |
| block_id / playlist_id | FK (CASCADE) | 무엇에 대한 알림 |
| title | VARCHAR(200) | 그때의 블록·조합 이름 |
| note | VARCHAR(300) | 돌려보낸 이유 |
| actor_nickname / count | | 마지막으로 담은 사람 / 담은 사람 수 (읽기 전까지 한 줄로 묶어 count만 늘림) |
| is_read | BOOLEAN | 읽음 |
| created_at / updated_at | TIMESTAMP | 목록은 updated_at 순, 90일 지나면 지움 |

## report (신고, V13)
웹·앱의 "신고". 관리자 페이지 > 신고에서 대상(`target_type`+`target_id`)별로 묶어 봄

| 컬럼 | 타입 | 설명 |
|------|------|------|
| target_type / target_id | VARCHAR(20) / BIGINT | `BLOCK`·`PLAYLIST`·`USER` + 그 id (FK 없음: 대상이 지워져도 기록은 남음) |
| reason | VARCHAR(20) | `COPYRIGHT` 저작권 / `OFFENSIVE` 불쾌함 / `SPAM` 광고·도배 / `OTHER` 기타 |
| detail | VARCHAR(500) | 적은 말 (선택) |
| reporter_id | BIGINT NULL | 신고한 사람 (로그인 안 했으면 NULL, 탈퇴하면 NULL). 상대에게는 안 보임 |
| status | VARCHAR(20) | `OPEN` 새 신고 / `HIDDEN` 숨김 처리 / `DISMISSED` 문제없음 |
| created_at / resolved_at | TIMESTAMP | 처리하면 resolved_at |

- `playlist.is_hidden` (V13): 관리자가 신고로 숨긴 조합. 공개 목록·요즘 뜨는 조합·공유 링크·남이 보기·담기에서 빠짐, 만든 사람은 그대로 봄
- `users.upload_banned` (V13): 관리자가 업로드를 막은 사람. 블록 올리기·먼저 올리기가 403

## block.is_listed (상점에 보이는지, V11)
`BOOLEAN NOT NULL DEFAULT TRUE`. FALSE면 상점 목록·요즘 뜨는 소리·베타 손님 첫 블록에서만 빠짐 (승인·활성은 그대로라 이미 담은 사람은 그대로 들음). 지금은 관리자의 "샘플 숨기기"가 씀

## user_activity_day (쓴 날, V10)
로그인한 사람의 API 요청이 오면 그 사람의 한국 날짜로 하루 한 줄 (`ActivityInterceptor`, 서버 메모리로 하루 한 번만 DB에 씀). 관리자 통계 "다시 왔는지"

| 컬럼 | 타입 | 설명 |
|------|------|------|
| user_id | FK → users (CASCADE) | PK (user_id, day) |
| day | DATE | 한국 날짜 |

## listen_log (오래 들음, V10)
듣기 화면이 조합을 `minutes`분 넘게 재생하면 한 번 (지금은 10분). 같은 조합·같은 분은 6시간에 한 번만

| 컬럼 | 타입 | 설명 |
|------|------|------|
| user_id | FK → users (CASCADE) | |
| playlist_id | FK → playlist (CASCADE) | |
| minutes | INT | 1~600 |
| listened_at | TIMESTAMP | |

## 코인 (V16)

| 테이블·컬럼 | 설명 |
|------|------|
| `users.coin_paid` / `coin_bonus` | 충전 코인(돈 낸 것) / 받은 코인(관리자 지급·이벤트, 먼저 씀). 둘 다 0 이상 (CHECK) |
| `coin_transaction` | 코인 내역: `type`(GRANT·PURCHASE·CHARGE·REFUND·WELCOME·INVITE·DEBT·SUBSCRIPTION), `paid_amount`·`bonus_amount`(+ 늘어남 / - 줄어듦), `debt_amount`(V31), `balance_after`, `block_id`·`purchase_id`, `note`(관리자 이유), `external_id`(스토어 영수증 번호, UNIQUE → 같은 결제를 두 번 안 넣음) |
| `block_purchase` | 블록 구매: `buyer_id`·`block_id`·`creator_id`, `price` = `bonus_coins` + `paid_coins`, `creator_share` = 충전 코인 × 비율(내림), `settlement_id`(정산했으면). (buyer_id, block_id) UNIQUE |
| `creator_settlement` | 관리자가 "정산 완료로 표시"한 기록: `creator_id`, `coins`, `krw`, `note` |

- 산 블록은 `user_block.source = 'PURCHASE'` (뺄 수 없음)
- 코인을 바꿀 때는 `users` 그 줄을 `FOR UPDATE`로 잠가서 동시에 두 번 사도 한 번만 빠짐

## ai_usage (AI 사용 기록, V17)

| 컬럼 | 타입 | 설명 |
|------|------|------|
| user_id | FK → users (SET NULL) | 부른 사람 |
| feature | VARCHAR(30) | 어디서 불렀나 (`TONIGHT` = 오늘 밤 조합) |
| model | VARCHAR(60) | 부른 모델 (기본 `claude-haiku-5-5`) |
| input_tokens / output_tokens | INTEGER | 토큰 수 (관리자 통계의 대략 요금) |
| ok / error | BOOLEAN / VARCHAR(60) | 성공했는지 · 실패 이유(`refusal`·`api_500`·`bad_json`·`no_triggers`…) |
| created_at | TIMESTAMP (UTC) | 한 사람·사이트 전체 하루 횟수(한국 시간)를 이걸로 셈 |

- AI를 부를 때마다 한 줄 (실패도). **적은 문장은 저장하지 않음** (문장은 만든 조합의 설명으로만 남음)

## 잠 기록 (V18)

| 테이블·컬럼 | 설명 |
|------|------|
| `sleep_night` | 밤마다 한 줄 (user_id, night PK): `rating` 0 건너뜀 · 1 못 잤어요 · 2 그저 그래요 · 3 잘 잤어요, `rated_at` |
| `sleep_night_playlist` | 그 밤에 틀었던 조합 (답할 때 `play_log`·`listen_log`에서) → 잘 잔 밤의 트리거를 취향 점수에. 조합을 지우면 같이 지워짐 |

- 밤 = 한국 시간 그날 17시 ~ 다음 날 17시. 얼마나 들었는지는 `listen_log.minutes`(10·30·60·120·240·480분 단계마다 한 줄)
- 탈퇴하면 `sleep_night`를 지움 (users 줄은 익명으로 남으니 직접)

## 크리에이터 숨기기 (V20)

| 테이블·컬럼 | 설명 |
|------|------|
| `user_hidden_creator` | 내가 숨긴 크리에이터 (user_id, creator_id PK, 둘 다 users FK CASCADE, 나 자신은 CHECK로 막음), `created_at` |

- 목록 쿼리마다 `NOT EXISTS (SELECT 1 FROM user_hidden_creator hc WHERE hc.user_id = 보는 사람 AND hc.creator_id = b.uploader_id | p.user_id)`: 블록 검색(`BlockSearchCondition.hiddenFor`)·요즘 뜨는 소리·공개 조합·요즘 뜨는 조합·추천 블록/조합·오늘 밤 조합 무료 블록. **새로 상점·공개 조합 목록을 만들면 이 조건도 넣기**
- 탈퇴하면 그 사람이 숨긴 목록을 지움 (users 줄은 익명으로 남아서 직접)

## 듣고 싶은 소리 요청판 (V23)

| 테이블·컬럼 | 설명 |
|------|------|
| `sound_request` | 요청 한 줄: `user_id`(users FK CASCADE), `text`(2~60자, 서버가 다듬음), `category_id`(트리거 묶음 = 대분류, 선택), `is_hidden`(관리자가 신고로 숨김), `created_at` |
| `sound_request_vote` | "나도" (request_id, user_id PK, 둘 다 CASCADE). 쓴 사람도 한 줄 |
| `block.request_id` | 이 블록이 답한 요청 (요청을 지우면 NULL) |
| `users.notify_request` | 요청한 소리가 올라왔을 때 알림 (기본 켬) |

- 같은 글 찾기 = `regexp_replace(lower(text), '\s', '', 'g')`(띄어쓰기·대소문자 무시). 답한 블록은 상점에 보이는 것(승인·사용 중·상점에 올림)만 셈
- 알림 종류에 `REQUEST_ANSWERED`, 신고 대상에 `REQUEST`

## 환영 코인 · 친구 초대 (V24)

| 테이블·컬럼 | 설명 |
|------|------|
| `users.invite_code` | 내 초대 코드 8글자 (처음 볼 때 만듦, UNIQUE) |
| `users.invited_by` | 나를 초대한 사람 (탈퇴하면 NULL) |
| `users.welcome_coins_at` | 환영 코인을 받은 때 (한 번만, `UPDATE … WHERE welcome_coins_at IS NULL`로 두 번 안 줌) |
| `users.invite_rewarded_at` | 초대 코인을 받은 때 (친구 쪽, 초대한 사람 몫도 이때 같이) |

- 코인 내역 `coin_transaction.type`에 `WELCOME`·`INVITE`(받은 코인), 알림 종류에 `COIN_WELCOME`·`COIN_INVITED`·`COIN_INVITE_FRIEND`

## 블록 찜 (V25)

| 테이블·컬럼 | 설명 |
|------|------|
| `user_block_wish` | 찜한 블록 (user_id, block_id PK, 둘 다 CASCADE), `created_at` |

- `user_block`에 줄이 생기면(담기·사기) 트리거 `trg_user_block_drop_wish`가 그 찜을 지움. 탈퇴하면 지움

## 팔로우 · 팅글 왔어요 · 팅글 찾기 (V26)

| 테이블·컬럼 | 설명 |
|------|------|
| `user_follow_creator` | 팔로우한 크리에이터 (user_id, creator_id PK, 둘 다 CASCADE, 나 자신은 안 됨), `created_at`. 색인 `creator_id`(팔로워 수·새 블록 알림 보낼 사람) |
| `users.notify_follow` | 팔로우한 크리에이터의 새 블록 알림 (기본 켜짐) |
| `block_tingle` | "팅글 왔어요" 표시 (user_id, block_id, `day` PK = 한 사람·한 블록·한국 날짜 하루 한 번), `playlist_id`(어느 조합을 듣다가, 지우면 NULL), `created_at`. 색인 `(block_id, created_at)`·`created_at` |
| `user_tingle_test` | 팅글 찾기 답 (user_id, category_id PK = 트리거 묶음), `score` 2 팅글 와요 · 1 괜찮아요 · 0 별로예요. 다시 하면 통째로 바꿈 |

- 알림 종류에 `NEW_BLOCK`(팔로우한 크리에이터의 블록이 처음 승인되고 상점에 보일 때)
- 요즘 뜨는 블록 = 최근 N일 들은 수 + 팅글 표시 × 3. 내 취향 점수 = 팅글 표시(블록마다 3번까지 × 1.5, 60일) + 테스트 답(2 → +3, 1 → +1, 0 → -1.5)
- 탈퇴하면 팔로우·테스트 답은 지우고, 팅글 표시는 익명 계정 이름으로 남음(블록 숫자가 갑자기 줄지 않게)

## 웹·앱 오류 기록 (V27)

| 테이블·컬럼 | 설명 |
|------|------|
| `client_error` | 웹·앱에서 난 오류. `fingerprint`(웹·앱·종류·메시지로 만든 값, UNIQUE = 같은 오류는 한 줄) · `client` web/app · `kind` error/promise/render/native · `message`(500자) · `stack` · `page` · `app_version` · `platform` · `user_agent` · `last_user_id`(마지막으로 겪은 사람, 탈퇴하면 NULL) · `hits` · `is_resolved`(다시 나면 FALSE로) · `first_seen_at` · `last_seen_at`. 색인 `(is_resolved, last_seen_at DESC)`. 30일 동안 다시 안 나면 지움 |

## 크리에이터 소개 (V28)

| 테이블·컬럼 | 설명 |
|------|------|
| `users.bio` | 한 줄 소개 (100자, 링크 안 됨) |
| `users.links` | 링크 (줄바꿈으로 나눈 http(s) 주소, 3개까지) |
| `users.avatar_key` | 올린 프로필 사진 파일 키 (`avatars/{id}-….jpg`, 256px). 탈퇴하면 파일까지 지움 |

## 휴대폰 알림 (V30)

| 테이블·컬럼 | 설명 |
|------|------|
| `push_token` | 휴대폰 알림을 받을 기기 (`user_id` CASCADE, `token` Expo 푸시 토큰 UNIQUE = 다른 계정이 올리면 옮김, `platform` ios/android, `created_at`·`updated_at`). 한 사람 10대까지 |
| `notification.pushed_at` | 휴대폰으로 보낼 차례를 잡은 시각 (NULL = 아직). 색인 `idx_notification_unpushed (id) WHERE pushed_at IS NULL`. V30 전에 있던 알림은 `created_at`으로 채워 보내지 않음 |

- 코인 충전(인앱결제)은 새 표 없이 `coin_transaction` (`type = CHARGE`, `external_id` = `google:주문번호`·`apple:거래번호` UNIQUE로 한 결제 한 번)

## 스토어 환불 → 코인 회수 (V31)

| 테이블·컬럼 | 설명 |
|------|------|
| `users.coin_debt` | 갚을 코인: 스토어에서 환불된 결제의 코인을 이미 써서 못 뺀 만큼 (0 이상 CHECK). 다음에 들어오는 코인으로 먼저 갚음 |
| `coin_transaction.debt_amount` | 갚을 코인이 바뀐 만큼 (`REFUND`면 + 생김, `DEBT`면 - 갚음). `type`에 `DEBT` 추가. 환불 줄은 `external_id` = `refund:충전 내역 id` (한 충전 한 번) |
| `block_purchase.refunded_coins` | 이 구매에 쓴 충전 코인 중 환불된 결제의 것 (0 ~ `paid_coins` CHECK). 그만큼 `creator_share`를 줄임 (정산 안 한 구매만) |

- 알림 종류에 `COIN_REFUNDED`

## 코인 패스 구독 (V32)

| 테이블·컬럼 | 설명 |
|------|------|
| `coin_subscription` | 스토어 자동 갱신 구독 하나에 한 줄: `user_id`(탈퇴하면 지움), `platform`(android·ios), `product_id`, `store_ref`(구글 결제 토큰 · 애플 처음 거래번호, `(platform, md5(store_ref))` UNIQUE), `status`(ACTIVE·CANCELED·GRACE·ON_HOLD·PENDING·EXPIRED·REVOKED CHECK), `auto_renew`, `expires_at`(이번 달이 끝나는 때, UTC), `test`(테스트 결제), `checked_at`(스토어에 마지막으로 물어본 때) |
| `idx_coin_subscription_due` | 끝나지 않은 구독의 `expires_at` (부분 색인) → 한 시간마다 갱신될 때가 된 것만 빨리 찾음 |

- 달마다 코인은 `coin_transaction` `type = SUBSCRIPTION`(충전 코인), `external_id` = 그 달의 주문 `google:주문번호`·`apple:거래번호` → 같은 달 한 번, 환불은 V31 그대로
- 알림 종류에 `COIN_PASS`

## 앱 버전 안내 (V33)

| 테이블·컬럼 | 설명 |
|------|------|
| `app_release` | 휴대폰 종류마다 한 줄 (`platform` android·ios PK): `min_version`(이보다 낮은 앱은 업데이트 필수), `latest_version`(이보다 낮으면 홈 "새 버전" 띠), `store_url`(업데이트 버튼이 여는 곳, 애플은 앱을 등록하기 전엔 비어 있음), `updated_at`. 처음엔 둘 다 `0.0.0` · 안드로이드는 플레이 스토어 주소 |

## 찾아보기 색인 (V19)

사람이 많아져도 느려지지 않게 추가한 색인 (표 내용은 그대로). 가짜 데이터(사람 3만 · 담기 45만 · 조합 블록 48만 · 재생 300만 줄)로 잰 시간:

| 색인 | 쓰는 곳 | 전 → 후 |
|------|------|------|
| `user_block (block_id, acquired_at)` | 블록마다 담은 사람·이번 주, 크리에이터 통계·페이지 "담은 사람" | 블록 목록 숫자 497 → 12ms, 크리에이터 페이지 30 → 2ms |
| `playlist_block (block_id)` | 블록이 쓰인 남의 조합 | 통계 합계 85 → 9ms |
| `play_log (target_type, target_id, played_at)` | 크리에이터 통계 "최근 14일 들음" (내 블록·내 블록이 든 조합만 바로 찾기) | 14일 막대 263 → 27ms (쿼리도 `ANY (ARRAY(…))`로) |
| `listen_log (playlist_id)` · `sleep_night_playlist (playlist_id)` · `notification (playlist_id)` | 조합을 지울 때 같이 지워지는 기록 찾기 | 조합 지우기 15 → 2ms |

- 블록 기준으로 찾는 새 쿼리를 만들면 이 색인을 쓰는지 `EXPLAIN ANALYZE`로 확인. `user_block` PK는 (user_id, block_id) 순서라 블록만으로는 못 찾음
- 요즘 뜨는 소리·조합(최근 7일 모든 재생 집계)은 같은 데이터에서 30~50ms라 그대로 둠

## user_block (내 블록함, V3)

| 컬럼 | 타입 | 설명 |
|------|------|------|
| user_id | FK → users (CASCADE) | PK (user_id, block_id) |
| block_id | FK → block | |
| source | VARCHAR(20) | `FREE`(무료 담기, 뺄 수 있음) / `PURCHASE`(구매) / `CREATOR`(직접 올림, 승인 시 자동) / `GRANT`(운영자 지급) |
| acquired_at | TIMESTAMP | 담은 시각 |

편집기·플레이리스트에는 여기 있는 블록만 쓸 수 있음. 같은 블록을 조합 안에서 여러 번 써도 한 줄이면 충분.

## block_tag
`(block_id, tag_id)` PK, 블록 삭제 시 함께 삭제

## playlist (블록 두 줄)

| 컬럼 | 타입 | 설명 |
|------|------|------|
| id | BIGSERIAL PK | |
| user_id | FK → users (CASCADE) | |
| title / description | | |
| title_en / description_en | VARCHAR(100) / TEXT | 영어 화면 제목·소개 (V15, 샘플 조합, 담아 오면 같이 복사). 저장할 때 영어 제목을 그대로 보내면 한국어 제목은 그대로, 제목을 새로 쓰면 영어 제목은 비워짐 |
| total_duration | INTEGER | 초 = max(메인 트랙 길이, 믹스 트랙 끝), 최대 10시간 |
| is_public | BOOLEAN | 공개면 비로그인도 조회 가능 |
| listen_minutes | INTEGER | 얼마나 들을까요? 0 = 한 바퀴만, 그 외 분 (0~600, V3) |
| play_count | INTEGER | |
| source_playlist_id | FK → playlist (SET NULL) | 남의 공개 조합을 **담아 온 복사본**이면 원본 id (V6). `(user_id, source_playlist_id)` 유일 → 같은 조합은 한 번만 담김 |

## playlist_layer (트랙)

| 컬럼 | 타입 | 설명 |
|------|------|------|
| id | BIGSERIAL PK | |
| playlist_id | FK → playlist (CASCADE) | |
| role | VARCHAR(20) | `MAIN`(순서대로 이어 재생) / `MIX`(지정한 시각에만 겹쳐 재생) — 플레이리스트당 각 1개 |
| volume | NUMERIC(3,2) | 0.00 ~ 1.00 |

## playlist_block (트랙에 놓인 블록)

| 컬럼 | 타입 | 설명 |
|------|------|------|
| id | BIGSERIAL PK | |
| layer_id | FK → playlist_layer (CASCADE) | |
| block_id | FK → block (삭제 연쇄 없음) | 같은 블록 여러 번 가능 |
| sort_order | INTEGER | 메인: 재생 순서 / 믹스: 시작 시각 순 |
| repeat_count | INTEGER | 연속 반복 횟수 1~200 (V2) |
| start_seconds | INTEGER | 믹스 트랙의 시작 시각(초), 메인은 NULL (V2) |
| pan | SMALLINT | 들리는 곳 -100 왼쪽 귀 ~ 0 양쪽(기본) ~ 100 오른쪽 귀 (V29) |
| volume | SMALLINT | 크기 10~150 %, 기본 100 (V29) |

## play_log (재생 기록)

| 컬럼 | 타입 | 설명 |
|------|------|------|
| user_id | FK → users | |
| target_type | VARCHAR(10) | `BLOCK` / `PLAYLIST` |
| target_id | BIGINT | |
| played_at | TIMESTAMP | |

같은 사용자가 30분 안에 다시 재생하면 기록하지 않음. 나중에 **크리에이터 수익 배분 근거 데이터**로 사용.

## audio_render (완성본)

| 컬럼 | 타입 | 설명 |
|------|------|------|
| composition_hash | VARCHAR(64) UNIQUE | 구성(파일·순서·반복·시작 시각·볼륨 + 믹싱 버전)의 SHA-256 |
| composition_json | TEXT | 만들 때 쓰는 구성 정보 (플레이리스트가 나중에 바뀌어도 영향 없음) |
| status | VARCHAR(20) | `PENDING` → `PROCESSING` → `DONE` / `FAILED` |
| file_key | VARCHAR(500) | `renders/{hash}.mp3` |
| duration | INTEGER | 실제 파일 길이(초) |
| error_message | VARCHAR(1000) | 실패 사유 (서버 로그용) |
| progress | INTEGER | 만드는 중 진행률 0~100 (V2) |

서로 다른 플레이리스트라도 구성이 같으면 같은 해시 → 파일 하나를 함께 씀.
서버가 재시작되면 `PROCESSING`이던 작업을 `PENDING`으로 되돌려 다시 만듦.

---

## 향후 추가 예정
- subscription (구독), 스토어 환불 알림 → 코인 회수

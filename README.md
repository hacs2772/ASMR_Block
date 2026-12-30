# 🎧 ASMR Block

> 나만의 ASMR을 블록처럼 조합하세요

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![Version](https://img.shields.io/badge/version-0.1.0-green.svg)

---

## 📌 프로젝트 소개

**ASMR Block**은 짧은 ASMR 사운드 블록을 조합하여 나만의 ASMR 플레이리스트를 만드는 서비스입니다.

### 문제 인식
- 유튜브에서 원하는 ASMR을 찾아도, 특정 부분(팅글 포인트)만 반복해서 듣기 어려움
- 사람마다 좋아하는 소리가 다르고, 원하는 길이도 다름
- 기존에는 직접 다운받아 편집하는 방법밖에 없음

### 해결책
- 3~4분 단위의 **짧은 ASMR 블록**을 제공
- 사용자가 블록을 **자유롭게 조합**하여 나만의 ASMR 생성
- 블록을 나무판에 **딸깍 끼워 맞추는 시각적 경험** 제공 (왼쪽 → 오른쪽으로 흐르는 두 줄)

---

## ✨ 주요 기능

### 지금 되는 것 (베타)
- **나만의 팅글** — 팅글이 오는 소리는 사람마다 달라서, 좋아하는 **트리거**(탭핑·바스락·귓속말 …)만 골라 쌓음. 매니아 말(팅글·트리거·레이어드·노토킹)은 그대로 쓰고, 처음 온 사람에겐 단어장, 10초씩 듣고 고르는 **팅글 찾기**, 트리거만 고르면 쌓아 주는 **첫 조합 바로 만들기**
- **불 끈 밤의 방 같은 화면** — 진짜 사진이 든 **유리 블록**이 나무판 돌기에 딱 맞게 끼워지고, 지금 나오는 블록에만 불이 켜짐. 그림은 Blender로 만든 3D ([만드는 법](./asmr-block/design/README.md))
- **블록 상점** — 원목 선반 위의 유리 블록. 요즘 뜨는 · 내 취향 · 전체 · 무료, **트리거 묶음 10개 › 소분류 50개**, 말소리·소리 느낌 태그로 좁히기, 이름·크리에이터·녹음한 곳으로 찾기, 찜 · 비슷한 소리. 유료(코인)는 앞 30초 맛보기
- **내 블록함** — 편집기에는 담은 블록만. 같은 블록은 몇 번을 복제해도 무료
- **조합 만들기(편집기)** — 블록 길이 = 소리 길이(**돌기 한 칸 = 1분**), 유리 색 = 트리거 묶음. 첫째 줄은 빈틈없이 이어지고, 다른 블록 위에 얹으면 둘째 줄(**레이어드**). 꾹 눌러 끌기 · 복제 · 블록마다 왼쪽/오른쪽 귀와 크기, 저장 전에도 **전체 듣기**
- **얼마나 들을까요?** — 한 바퀴를 30분~8시간 이어서 반복 재생, 끝에 서서히 작아지며 꺼짐. 듣다가 **잠들기 타이머**(15분~8시간·끄기)로 바꿀 수 있음. 잠금화면 조절, 앱은 휴대폰에 저장해 와이파이 없이 듣기
- **완성본** — 저장하면 서버가 두 줄을 크로스페이드·리미터로 끊김 없이 하나의 파일로 합치고, 다 되면 자동 재생
- **오늘 밤 조합** — "비 오는 날 카페에서 책 읽는 느낌" 한 줄이면 어울리는 블록을 두 줄로 쌓아 줌 ([AI 켜는 법](./asmr-block/docs/ai_guide.md), 키가 없으면 낱말과 내 취향으로)
- **잠 기록** — 아침에 "어젯밤 잘 잤어요?" 한 번 누르기 → 최근 7일 리포트, 잘 잔 밤의 소리를 추천에 반영
- **추천 조합** — 남이 쌓은 공개 조합을 듣고 **한 번에 담기**, 담은 블록·들은 기록으로 취향에 맞춰 정렬
- **크리에이터** — 휴대폰 녹음이나 영상에서 쓸 구간만 골라 올리기, 유리 블록 안에 내 사진, 검수 뒤 판매, 통계·수익, 크리에이터 페이지·팔로우, 듣고 싶은 소리 요청판, 녹음 가이드
- **공유** — 조합·블록·크리에이터 링크를 카톡에 붙이면 유리 블록 그림 카드로 미리보기
- **코인** — 환영·친구 초대 코인, 유료 블록 사기. 충전(인앱결제)·코인 패스(구독)·앱 광고는 준비 끝, 아직 꺼 둠
- **안전** — 신고, 크리에이터 숨기기, 검수, 요청 횟수 제한, 회원 탈퇴
- **관리자 페이지(웹 `/admin`)** — 블록 검수(이유와 함께 돌려보내기), 트리거 종류·소리 느낌 태그, 신고·의견·오류·통계·코인·앱 버전. 바꾸면 앱·웹에 바로 보임(앱 업데이트 필요 없음)
- **한국어 · 영어** — 웹·앱 화면, 서버 안내, 알림, 공유 미리보기까지

### 다음 (출시)
- 진짜 녹음 블록 채우기 → 베타 모집 → 스토어 출시 ([할 일 순서](./asmr-block/docs/store_guide.md))
- 코인 충전·코인 패스 켜기 ([안내](./asmr-block/docs/iap_guide.md)) · 앱 광고 켜기 ([안내](./asmr-block/docs/ads_guide.md))
- 추천·AI 더 키우기 → [추천·AI 로드맵](./asmr-block/docs/recommendation_roadmap.md)

---

## 🛠 기술 스택

### Backend
| 기술 | 설명 |
|------|------|
| Java 21 | 메인 언어 |
| Spring Boot 4.1 | 프레임워크 |
| Spring Security | 인증/인가 |
| JWT | 토큰 기반 인증 |
| MyBatis | SQL 매퍼 |
| PostgreSQL 16 | 데이터베이스 |
| Flyway | DB 테이블 버전 관리 (`db/migration`) |
| Swagger (springdoc) | API 문서 / 테스트 화면 |
| Testcontainers | 실제 DB로 API 통합 테스트 |
| ffmpeg | 음원 변환·음량 정규화·완성본 믹싱 |
| Cloudflare R2 (S3 호환) | 파일 저장소 — 준비 끝, 키를 넣으면 이 PC 디스크 → R2 (`asmr-block/docs/r2_guide.md`) |

### Mobile (메인 앱)
| 기술 | 설명 |
|------|------|
| Expo SDK 58 / React Native 0.88 | iOS·안드로이드 앱 |
| TypeScript, Expo Router | 언어, 화면 이동 |
| expo-audio | 백그라운드 재생, 잠금화면 컨트롤 |
| TanStack Query, zustand | 서버 데이터, 앱 상태 |

### Frontend (웹사이트 — 앱과 같은 밤 화면·유리 블록, 조합 만들기·블록 판매)
| 기술 | 설명 |
|------|------|
| React 18, React Router 7 | 화면, 화면 이동 |
| Zustand | 상태 관리 |
| Axios | HTTP 클라이언트 |
| Tailwind CSS | 스타일링 |
| WebGL · Web Audio API | 첫 화면의 불빛과 소리 |
| i18next | 한국어·영어 |

### 그림
| 기술 | 설명 |
|------|------|
| Blender(bpy) · Python | 유리 블록·나무판·첫 화면·앱 아이콘 (`asmr-block/design/`) |
| Java2D | 공유 미리보기 카드 |

### Infra
| 기술 | 설명 |
|------|------|
| 내 PC + Cloudflare Tunnel | 공개 서버 asmrblock.com (`docker-compose.public.yml`, 자동 백업) |
| Cloudflare R2 | 파일 저장소 (준비 끝, 키를 넣으면 바뀜) |
| Docker Compose | 로컬 개발 환경 |
| GitHub Actions | 자동 테스트(백엔드·웹·앱·화면 검사) · 사이트 감시 |

---

## 📁 프로젝트 구조

```
asmr-block/
├── docker-compose.yml             # 개발용 전체 실행 (DB + 백엔드 + 웹)
├── docker-compose.public.yml      # 공개용 (asmrblock.com)
├── mobile/                        # 📱 Expo 앱 (메인 클라이언트)
├── frontend/                      # React 웹사이트
├── backend/                       # Spring Boot, 기능별 패키지 (block, playlist, render, coin …)
├── design/                        # 유리 블록·첫 화면·아이콘 3D 그림 만들기 (Blender)
├── e2e/                           # 화면 검사 (Playwright)
├── store/                         # 스토어 사진·그래픽
└── docs/                          # 문서: API 명세, DB 명세, 출시·결제·광고 안내
```

---

## 🎨 카테고리 체계

### 1단계: 트리거 묶음 (대분류 › 소분류)
블록은 **소분류**에 달리고, 묶음마다 **유리 색**이 정해져 있습니다. 묶음을 고르면 그 아래 소리가 모두 나옵니다. (관리자 페이지에서 추가·숨기기)

| 묶음 | 소분류 |
|----------|------|
| 탭핑·타건 | 탭핑, 키보드 타건, 시계·딸깍, 손톱 탭핑, 유리 탭핑 |
| 스크래칭·브러싱 | 스크래칭, 브러싱, 머리 빗기, 마이크 긁기, 천·옷 긁기 |
| 바스락 | 비닐·포장, 종이·책장, 뽁뽁이, 낙엽, 호일·과자봉지 |
| 귓속말·입소리 | 귓속말, 입소리, 숨소리·심장, 귀청소, 마사지 |
| 슬라임·왁스 | 슬라임, 왁스, 키네틱 샌드, 말랑이 |
| 커팅·부수기 | 커팅, 바삭·씹기, 요리·먹방, 비누 깎기, 얼음 |
| 빗소리·물 | 비, 물·계곡, 바다·파도, 텐트 빗소리, 천둥 |
| 자연·바람 | 바람·숲, 새소리, 모닥불, 밤 풀벌레, 눈 밟기 |
| 거리·장소 | 카페·도시, 거리·교통, 여행지, 도서관, 차 안, 비행기 안 |
| 노이즈·명상 | 컬러 노이즈, 생활 소음, 싱잉볼·명상, 선풍기·에어컨, 라디오 지지직 |

### 2단계: 소리 느낌 태그 18개 (블록마다 3개까지)
`부드러운` `촉촉한` `바삭한` `날카로운` `둔탁한` `묵직한` `끈적한` `몽글몽글` `느린` `빠른` `리드미컬한` `강한` `울림` `먹먹한` `귀 가까이` `양쪽 귀` `잠 오는` `집중용`

---

## 🧱 편집기 예시 — "산에서 빗물 떨어지는 소리"

```
 시간 →    0:00          3:00          6:00          9:00
 둘째 줄          [ 비 ]        [ 비 ]                     ← 바람 위에 얹은 빗소리 (2:00, 6:00부터), 사이는 빈칸
 첫째 줄   [ 바람 ][ 바람 ][ 바람 ]                        ← 나무판 돌기에 딸깍 끼워짐, 빈틈없이 이어짐
 얼마나 들을까요?  한 바퀴 · 30분 · 1시간(고름) · 3시간 · 8시간
```

- **첫째 줄**: 내 블록함에서 누르면 끝에 붙고, 꾹 눌러 끌면 원하는 자리에. 블록을 누르면 복제·옮기기·소리·빼기
- **둘째 줄 = 레이어드**: 블록을 끌어 다른 블록 위에 얹으면 두 소리가 함께 들림
- 블록 길이는 소리 길이(돌기 한 칸 = 1분), 유리 색은 트리거 묶음, 안의 사진은 크리에이터 사진(없으면 소리에 어울리는 기본 사진)

저장하면 서버가 두 줄을 하나의 파일(9분)로 합치고, 앱은 그걸 1시간 동안 이어서 들려줍니다.

---

## 🚀 시작하기 (Docker로 한 번에 실행)

### 1. 준비물 (한 번만 설치)
- [Docker Desktop](https://www.docker.com/products/docker-desktop/) — 설치 후 **실행해 두기**
- [Git](https://git-scm.com/downloads)
- 에디터: VS Code (선택: Claude Code 확장)

### 2. 실행
```bash
git clone https://github.com/hacs2772/ASMR_Block.git
cd ASMR_Block/asmr-block
docker compose up --build
```

첫 실행은 이미지 빌드 + 샘플 음원 생성 때문에 **5~10분** 걸립니다.
로그에 `Started AsmrBlockApplication` 이 보이면 준비 완료!

| 주소 | 내용 |
|------|------|
| http://localhost:3000 | 웹 화면 — 로그인: `test@asmrblock.com` / `password123` |
| http://localhost:8080/swagger-ui.html | API 문서 + 화면에서 바로 호출 (로그인 후 받은 accessToken을 **Authorize**에 붙여넣기) |
| localhost:5432 | PostgreSQL — `postgres` / `postgres`, DB `asmrblock` |

> 샘플 음원 12개(빗소리, 파도, 싱잉볼, 심장박동 등)는 ffmpeg로 **합성한 테스트용 음원**입니다.
> 실제 녹음/무료 라이선스 음원이 생기면 교체하세요. (`asmr-block/backend/scripts/generate-sample-audio.sh`)

### 3. 끄기 / 다시 켜기 / 초기화
| 하고 싶은 것 | 명령어 |
|------|------|
| 끄기 | `Ctrl+C` 또는 `docker compose down` |
| 코드 수정 후 다시 실행 | `docker compose up --build` |
| DB·음원까지 완전 초기화 | `docker compose down -v` |

### 4. 테스트
```bash
cd backend
./gradlew test        # Windows: gradlew.bat test
```
Docker Desktop이 켜져 있으면 테스트용 PostgreSQL을 자동으로 띄워서 API 전체를 검사합니다.
GitHub에 올리면 Actions에서도 자동으로 실행됩니다.

### 5. 휴대폰 앱으로 보기 📱
휴대폰에 **Expo Go** 앱을 설치하고, 서버를 켠 상태에서:
```bash
cd ASMR_Block/asmr-block/mobile
npm install
npx expo start
```
나오는 QR 코드를 휴대폰으로 찍으면 앱이 열립니다 (휴대폰과 PC가 같은 와이파이).
자세한 내용과 문제 해결: [mobile/README.md](./asmr-block/mobile/README.md)

**윈도우에서 한 번에 켜기**: `asmr-block` 폴더의 `start-windows.bat`를 더블클릭하면 최신 코드 받기 → Docker 확인 → 서버 창과 앱(QR) 창을 열어 줍니다. (Docker Desktop은 먼저 켜 두세요)

**윈도우 PC + 아이폰에서 실제로 겪은 문제와 해결**
- `git`이 없다고 나오면: 설치 **전에** 열어 둔 PowerShell이라서 그래요 → 창을 새로 열기
- Docker 설치가 "Virtual Machine Platform" 때문에 실패하면: 관리자 PowerShell에서 `wsl --install` → 재부팅 → 다시 설치
- PowerShell에서 `npm`/`npx`가 보안 설정 오류를 내면: `npm.cmd install`, `npx.cmd expo start` 처럼 `.cmd`를 붙이기
- 아이폰 Expo Go가 "signed in" 오류를 내면: 무료 Expo 계정을 만들어 PC에서 `npx.cmd expo login`, 아이폰 Expo Go에서도 같은 계정으로 로그인
- 공유기 없이 인터넷에 바로 연결된 PC(주소가 192.168.… 이 아님)면 같은 와이파이가 아니어도 열려요. 이때는 윈도우 네트워크 프로필을 **"공용" 그대로** 두고, 안 쓸 땐 서버를 꺼 두세요

### 6. asmrblock.com 으로 다른 사람에게 보여 주기 🌐 (내 PC = 서버)

다른 사람이 핸드폰·컴퓨터로 **https://asmrblock.com** 에 들어오면 내 PC에서 켜 둔 서버를 보게 해요.
**Cloudflare Tunnel**을 써서 공유기 포트를 열지 않고, 집 IP도 드러나지 않아요. 비용은 도메인값(1년 약 10~11달러)뿐.

```
다른 사람 핸드폰 ──https──▶ Cloudflare ──터널──▶ 내 PC (docker: tunnel → web → backend → db)
```

**공개용은 개발용과 따로예요** (`docker-compose.public.yml`, 프로필 `public`)
- DB·올린 음원이 개발용과 따로 (개발용에서 실험해도 공개 사이트에 안 섞임)
- **테스트 계정(password123) 없이** 시작. 관리자 계정은 `.env.public`에 내가 정한 이메일·비밀번호로
- 베타 참여자가 둘러볼 수 있게 **샘플 블록 20개·샘플 조합 5개**가 들어 있어요 (올린 사람 "ASMR Block 샘플", 소개에 "샘플 소리" — 컴퓨터로 만든 합성음, 전부 무료). 진짜 블록이 모이면 관리자 페이지 → 통계 → **"샘플 숨기기"** 한 번으로 샘플 블록·샘플 조합을 상점·추천 조합에서 내려요 (이미 담은 사람은 그대로 들음, 다시 보이게도 할 수 있음)
- 웹·API·음원이 한 주소(`https://asmrblock.com`, `/api`, `/files`)로. DB 포트는 밖으로 안 열림, API 문서(Swagger) 숨김
- 영상 업로드는 **90MB까지** (Cloudflare 무료 요금제가 한 번에 100MB까지만 받음)
- **개인정보 처리방침·이용약관**(`/privacy`, `/terms`, 베타판), 어디서나 **의견 보내기**, 관리자 페이지 **통계·의견** 탭, **자동 백업**
- 듣다가 다른 화면으로 가도 **소리와 잠들기 타이머가 이어지고**, 아래 작은 띠에서 멈추거나 돌아가요. 밤에 인터넷이 잠깐 끊겨도 **듣던 자리부터 저절로 다시** 이어져요 (15분 넘게 안 되면 멈춰 둠)
- 앱도 똑같이 다시 이어지고, 밤새 반복하는 조합은 **한 번 받은 소리를 휴대폰에 잠깐 두고** 틀어서 두 바퀴째부터는 데이터를 쓰지 않아요
- 휴대폰에서 **홈 화면에 추가**하면 앱처럼(주소창 없이) 열리고, 듣는 중엔 **잠금화면에 조합 이름·재생 버튼**. 카톡에서 열면 Safari·크롬으로 열라고 안내해요. 여는 곳은 첫 화면 띠의 "설치"나 메뉴의 "홈 화면에 설치"예요. 아이폰은 Safari **공유 버튼 → 홈 화면에 추가 → 추가** 순서이고, 처음 열면 한 번 다시 로그인해야 해요(베타 손님은 먼저 내 정보에서 "내 계정으로 만들기")

**처음 한 번 (순서대로)**
1. **도메인 사기**: [Cloudflare](https://dash.cloudflare.com) 가입 → Domain Registration → Register Domains → `asmrblock.com` 검색·구매 (www.asmrblock.com 도 같이 따라옴)
2. **터널 만들기**: Cloudflare 대시보드 → Zero Trust(또는 Networks) → **Tunnels** → Create a tunnel → **Cloudflared** → 이름 `asmrblock-pc`
   - 처음 Zero Trust에 들어가면 팀 이름과 요금제를 물어요 → **Free(0원)**. 결제 수단 등록을 요구할 수도 있지만 요금은 0원
   - 설치 화면에서 **Docker** 탭을 누르고, 명령어의 `--token` 뒤에 있는 **긴 글자만 복사** (명령어는 실행하지 않아도 돼요. 우리 `tunnel`이 대신 켜요)
3. **주소 연결** (같은 터널의 Public Hostname / Published application routes 에서 두 개 추가)
   - `asmrblock.com` → Type **HTTP**, URL **`web:80`**
   - `www.asmrblock.com` → Type **HTTP**, URL **`web:80`** (www로 들어오면 asmrblock.com 으로 넘어가요)
4. **`start-public.bat` 더블클릭** (asmr-block 폴더) → 메모장이 열리면 `CHANGE_ME` 세 곳을 바꾸고 저장
   - `TUNNEL_TOKEN` = 2번에서 복사한 글자 / `ADMIN_EMAIL` = 관리자 이메일 / `ADMIN_PASSWORD` = **10자 이상, 나만 아는 비밀번호**
   - 비밀키·DB 비밀번호는 자동으로 랜덤이에요. `.env.public`은 GitHub에 올라가지 않아요
5. **`start-public.bat` 한 번 더** → 처음엔 몇 분 걸려요 → 휴대폰 **와이파이를 끄고(LTE)** https://asmrblock.com 접속해 보기
6. 관리자 이메일로 로그인 → 위 메뉴 **관리자** → 진짜 녹음 블록을 올리고 승인 (샘플 옆에 같이 보여요)

**자동 백업 (공개용에 들어 있음)**
- `backup`이 **켜질 때 한 번 + 하루에 한 번** `asmr-block\backups` 폴더에 저장해요
  - `backups\db\asmrblock-날짜.sql.gz`: 가입자·조합·의견 등 DB 전체 (**14일치**만 남김, `.env.public`의 `BACKUP_KEEP_DAYS`로 바꿈)
  - `backups\media\`: 올린 소리(원본·서비스용)·영상·사진 (완성본·맛보기·샘플 소리는 다시 만들 수 있어서 뺌)
- 백업도 같은 PC 안에 있으니, **가끔 backups 폴더를 USB나 클라우드 드라이브에 복사**해 두세요. 개인정보가 들어 있으니 남에게 주지 마세요
- 지금 바로 한 번 백업 (asmr-block 폴더 PowerShell):
  ```bash
  docker compose -f docker-compose.public.yml --env-file .env.public exec backup sh /backup-loop.sh once
  ```
- **되살리기** (사고가 났을 때, 순서대로 PowerShell에 붙여 넣기. `파일이름`은 backups\db 안의 파일):
  ```bash
  docker compose -f docker-compose.public.yml --env-file .env.public stop backend
  docker compose -f docker-compose.public.yml --env-file .env.public exec -T backup sh -c "gunzip -c /backups/db/파일이름.sql.gz | psql -q -v ON_ERROR_STOP=1"
  docker compose -f docker-compose.public.yml --env-file .env.public exec -T backup sh -c "cp -a /backups/media/. /media/"
  docker compose -f docker-compose.public.yml --env-file .env.public start backend
  ```
  (공개 서버를 통째로 지웠다면 먼저 `start-public.bat`으로 다시 켠 뒤 위 순서대로)

**다른 PC로 옮기기** (예: 집 PC → 회사 PC. Cloudflare 설정은 그대로, 같은 터널 키라 새 PC로 저절로 연결)
- ⚠ **두 PC를 동시에 켜지 않기**: 같은 터널에 두 곳이 연결되면 방문자가 두 PC로 번갈아 가서, DB가 서로 다른 화면을 보게 돼요
1. **옛 PC**: 지금 바로 백업(위 명령) → `stop-public.bat` → USB에 복사: `.env.public`, `backups\db`의 **가장 최근 파일 1개**, `backups\media` 폴더 통째로
2. **새 PC**: Docker Desktop·Git 준비, `netstat -ano | findstr :8088` 이 비어 있는지 확인 (다른 프로그램이 8088을 쓰면 `docker-compose.public.yml`의 `8088`을 다른 번호로)
3. `git clone -b feature/phase5-sell-and-edit https://github.com/hacs2772/ASMR_Block.git`
4. USB의 `.env.public` → `asmr-block` 폴더, `media` → `asmr-block\backups\media`, DB 파일 → `asmr-block\backups\db\home.sql.gz` (이름 바꾸기)
5. `start-public.bat` → 다 켜지면 위 **되살리기** 4줄을 `파일이름` 대신 `home`으로 실행
6. 휴대폰 LTE로 확인. 완성본·맛보기 소리는 옮기지 않아도 처음 들을 때 저절로 다시 만들어져요 (처음 한 번 조금 걸림)
7. 새 PC에 **계속 켜 두기** 설정(아래). 앞으로 업데이트·백업은 새 PC에서. 옛 PC에서는 `start-public.bat`을 실행하지 않기 (개발용 `docker compose up`은 괜찮음)
- 다른 Docker 프로젝트와 같이 써도 돼요 (이름 `asmr-block-public`으로 따로 묶임). 단 `docker system prune --volumes`·`docker volume prune`은 공개용 DB까지 지울 수 있으니 쓰지 않기

**검색에 나오게 하기 (무료, 한 번만)**
- 주소창에 `asmrblock.com`을 치면 지금도 바로 들어와요. `asmrblock`만 치면 **검색**이 되기 때문에, 검색 엔진에 사이트를 알려 줘야 나와요
- 준비해 둔 것: 검색 설명·키워드, 링크 공유 카드 그림(`asmr-block/frontend/public/og-image.jpg`, 카톡에 링크를 붙이면 보임, `node scripts/make-og-image.js`로 다시 만듦), `robots.txt`, `sitemap.xml`
- **Google Search Console** (search.google.com/search-console): 도메인 `asmrblock.com` 추가 → Cloudflare로 자동 확인 → Sitemaps에 `https://asmrblock.com/sitemap.xml`
- **네이버 서치어드바이저** (searchadvisor.naver.com, 한국 사용자는 네이버를 많이 씀): 사이트 등록 `https://asmrblock.com` → 소유 확인은 **HTML 태그**(받은 `naver-site-verification` 값을 `asmr-block/frontend/public/index.html`에 넣고 `start-public.bat` 다시 실행) → 요청 > 사이트맵 제출
- 검색 결과에 나오기까지 며칠~2주쯤 걸려요

**계속 켜 두려면 (PC 설정)**
- Windows 설정 → 시스템 → 전원 → **절전 모드: 안 함** (화면 꺼짐은 괜찮아요)
- Docker Desktop 설정 → General → **Start Docker Desktop when you sign in** 켜기
  → PC를 다시 켜고 로그인하면 공개 서버도 저절로 다시 켜져요 (`restart: unless-stopped`)
- Windows 업데이트로 재부팅되면 **로그인해야** Docker가 켜져요 (밤사이 꺼질 수 있음)
- 끄기: `stop-public.bat` (DB·올린 음원은 남아요). 코드가 바뀌면 `start-public.bat`을 다시 실행 (git pull + 다시 빌드)
- **PC가 꺼지면 메일로 바로 알림 받기**(한 번만, 추천): Cloudflare 대시보드 → **Alerts → Platform Notifications → Create a Notification** → **Tunnel Health Alert** 고르기 → 이름과 받을 메일 적기 → Create. PC·Docker가 꺼져 터널이 끊기면 Cloudflare가 메일을 보내요
  - GitHub "사이트 감시"도 그대로 돌지만, 15분마다로 예약해도 GitHub이 자주 건너뛰어서 **실제로는 5시간쯤에 한 번** 확인해요 (웹은 열리는데 서버만 멈춘 경우까지 잡아 줌)
- PC가 꺼져 있으면 사이트에 Cloudflare 오류 화면이 보여요. 사람이 많아지면 그때 유료 서버로 옮기기
- **파일을 클라우드(Cloudflare R2)로**: `.env.public`에 키 6줄 넣고 재시작하면 끝, 옛 파일도 저절로 옮겨져요 → [`asmr-block/docs/r2_guide.md`](./asmr-block/docs/r2_guide.md) (베타 동안은 거의 0원)

### 7. 안드로이드 앱 설치 파일(APK) 만들기 📲 (무료)

asmrblock.com 에 붙는 **진짜 안드로이드 앱**을 만들어서, 링크 하나로 베타 참여자 휴대폰에 설치하게 해요.
빌드는 Expo 클라우드(EAS)가 해 줘서 PC에 안드로이드 개발 도구를 깔 필요가 없어요. 설정은 `asmr-block/mobile/eas.json`에 다 들어 있어요
(`preview` = 바로 설치하는 APK, `production` = 나중에 Play 스토어용, 둘 다 서버 주소 `https://asmrblock.com/api/v1`).

**준비 (한 번만)**
- [expo.dev](https://expo.dev) 무료 가입 (구글 계정으로 가능)
- PC에 Node.js가 있는지: PowerShell에서 `node -v` → 숫자가 안 나오면 [nodejs.org](https://nodejs.org)에서 LTS 설치

**만들기** (`asmr-block\mobile` 폴더에서 PowerShell, 한 줄씩)
```bash
npm install
```
```bash
npx eas-cli@latest login
```
```bash
npx eas-cli@latest build -p android --profile preview
```
- 처음엔 두 가지를 물어봐요. 둘 다 **Enter(Yes)**
  - `Create an EAS project?` → 내 Expo 계정에 "asmr-block" 프로젝트를 만듦
  - `Generate a new Android Keystore?` → 앱 서명 열쇠를 Expo가 만들어 안전하게 보관 (나중에 Play 스토어에 올릴 때도 같은 열쇠)
- 10~20분 기다리면 **설치 링크와 QR**이 나와요 (expo.dev → 내 프로젝트 → Builds 에서도 보임)
- 첫 빌드가 끝나면 `mobile\app.json`에 `projectId` 한 줄이 생겨요 → 그 번호를 Claude에게 알려 주면 저장소에 넣어 둬요 (그 전까지 이 파일은 그대로 두기)

**설치하기 (안드로이드 휴대폰)**
- 링크를 열거나 QR을 찍어서 APK 내려받기 → 열기 → "출처를 알 수 없는 앱 설치"를 물으면 **허용** → 설치
- 베타 참여자에게도 같은 링크를 보내면 돼요. 앱을 고치면 같은 명령으로 다시 만들고, 새 APK를 깔면 위에 덮어써져요 (버전 번호는 Expo가 알아서 올림)

**진짜 앱에서 꼭 확인할 것**: 앱 아이콘·첫 화면 / 베타로 바로 시작 / 조합 재생 → **화면을 꺼도 계속 들리는지** / **잠금화면의 재생 버튼** / 30분 잠들기 타이머 / 블록 판매에서 영상 고르기·구간 고르기
- 앱은 공개 서버(지금은 회사 PC)에 붙어요. 서버가 꺼져 있으면 앱도 "서버에 연결할 수 없어요"
- 아이폰 앱은 애플 개발자 계정(1년 약 13만 원)이 필요해서 나중에. 그때까지 아이폰은 웹사이트를 홈 화면에 추가해서 써요

### (선택) Docker 없이 개발 모드로 실행
Java 21, Node 22, ffmpeg 가 필요합니다.
```bash
docker compose up -d db                                   # DB만 Docker로
cd backend && ./scripts/generate-sample-audio.sh ./media  # 샘플 음원 (처음 한 번)
./gradlew bootRun                                         # 백엔드 :8080
cd ../frontend && npm install && npm start                # 웹 :3000
```

---

## 📋 API 문서

자세한 API 명세는 [api_specification.md](./asmr-block/docs/api_specification.md)를 참고하세요.

### 주요 엔드포인트
| Method | Endpoint | 설명 |
|--------|----------|------|
| POST | /api/v1/auth/signup | 회원가입 |
| POST | /api/v1/auth/login | 로그인 |
| GET | /api/v1/blocks | 블록 목록 조회 |
| GET | /api/v1/categories | 카테고리 목록 |
| POST | /api/v1/playlists | 플레이리스트 생성 |
| PUT | /api/v1/playlists/{id} | 플레이리스트 수정 |

---

## 📊 DB 설계

자세한 테이블 명세는 [database_schema.md](./asmr-block/docs/database_schema.md)를 참고하세요.

### ERD 요약
```
users
  └── playlist (1:N)
        └── playlist_block (1:N) ──→ block (N:1)
  └── block (1:N)
        └── block_tag (1:N) ──→ sound_tag (N:1)
        └── sound_category (N:1)
```

---

## 🗓 개발 로드맵

- [x] 기획 및 설계
- [x] DB 테이블 설계
- [x] API 명세서 작성
- [x] **0단계: 기반 정리** — 인증/보안 버그 수정, Spring Boot 4 · Java 21, Flyway, Docker Compose, 샘플 데이터·음원, 자동 테스트
- [x] **1단계: 백엔드 확장** — 기능별 패키지 재구성, 메인/배경 2트랙, ffmpeg 완성본, 음원 업로드·관리자 승인, 회원 탈퇴, 웹 편집기
- [x] 파일 저장소: Cloudflare R2(S3 호환) 준비 — 키만 넣으면 바뀜, 옛 파일 자동 옮기기 (`asmr-block/docs/r2_guide.md`) · 오래된 완성본 정리
- [x] **2단계: 모바일 앱 MVP** (Expo) — 편집기, 완성본 백그라운드 재생·잠금화면, 수면 타이머, 오프라인 저장
- [x] **2.5단계: 블록 타임라인** — 가로 타임라인·드래그 앤 드롭·반복·복제·확대/축소(최대 10시간), 메뉴 트리, 요즘 뜨는 소리, 완성본 진행률
- [x] **3단계: 블록 상점 · 내 블록함** — 무료 담기, 유료 30초 맛보기, 블록 편집기(두 줄·드래그·시간 말풍선), 얼마나 들을까요
- [x] **4단계: 구매 · 편집 · 업로드** — 판매자 업로드(가격 상한), 홈(요즘 뜨는 조합·광고 자리), 편집 중 전체 듣기, 저장 → 자동 완성본·재생
- [x] **나만의 팅글 · 공개** — 트리거 분류, 웹사이트, 관리자 페이지, asmrblock.com 공개, 영어판, 추천 · 오늘 밤 조합 · 잠 기록, 요청판 · 초대 · 찜 · 팔로우, 알림, 코인 (자세한 목록은 저장소 맨 위 `CLAUDE.md`의 로드맵)
- [x] **새 디자인 "불은 끄고, 소리를 켜요"** — 진짜 사진이 든 유리 블록과 불 끈 밤의 방 (웹 · 앱 · 공유 그림 · 아이콘 · 스토어 사진)
- [ ] 베타 모집 — 진짜 녹음 블록 채우기, 반응 보기
- [ ] 스토어 출시 — Play 내부 테스트 / TestFlight부터
- [ ] 수익화 켜기 — 코인 충전 · 코인 패스 · 앱 광고 (준비는 끝, 꺼 둠)

---

## 🌐 다국어 지원

| 언어 | 코드 | 상태 |
|------|------|------|
| 한국어 | ko | 완료 (웹 · 앱 · 서버) |
| English | en | 완료 (웹 · 앱 · 서버) |
| 日本語 | ja | 예정 |
| 中文 | zh | 예정 |

자세한 내용은 [i18n_guide.md](./asmr-block/docs/i18n_guide.md)를 참고하세요.

---

## 👨‍💻 개발자

**하지훈**
- 대학생 때부터 구상해온 아이디어를 드디어 실현!
- Java 웹 개발자

---

## 📄 라이선스

이 프로젝트는 MIT 라이선스를 따릅니다.

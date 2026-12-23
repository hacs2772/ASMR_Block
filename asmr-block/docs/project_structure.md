# ASMR Block - 프로젝트 폴더 구조

> 최종 수정일: 2026-12-23. 규칙과 자세한 설명은 저장소 맨 위 `CLAUDE.md`

```
asmr-block/
├── docker-compose.yml           개발용: DB + 백엔드 + 웹
├── docker-compose.public.yml    공개용(asmrblock.com): + Cloudflare Tunnel, 자동 백업
├── start-public.bat             공개 서버 PC에서 켜기·다시 켜기
├── backend/     서버
├── mobile/      앱 (메인)
├── frontend/    웹사이트 + 관리자 페이지
├── design/      유리 블록·첫 화면·아이콘 3D 그림 만들기 (Blender, 평소엔 필요 없음)
├── e2e/         화면 검사 (Playwright)
├── store/       스토어에 올릴 사진·그래픽
├── scripts/     공개 서버 도우미 (비밀값 만들기, 백업)
└── docs/        문서
```

## 백엔드 `backend/` (Spring Boot · MyBatis · PostgreSQL)

기능마다 한 폴더예요. 폴더 안에 컨트롤러 → 서비스 → 매퍼 → 주고받는 모양(`*Dtos.java`)이 같이 있어요.

```
src/main/java/com/asmrblock/
├── auth, user, security         로그인·회원, 프로필
├── category, block, library     트리거 분류·소리 느낌 태그, 블록(상점·올리기·검수), 내 블록함
├── playlist, render, audio      조합, 완성본 만들기, ffmpeg
├── play, recommend, tonight     재생 기록, 추천, 오늘 밤 조합(AI)
├── sleep, tingle, wish, follow  잠 기록, 팅글 왔어요·팅글 찾기, 찜, 팔로우
├── creator, request, share      크리에이터 페이지·통계, 듣고 싶은 소리 요청판, 공유 미리보기 카드
├── coin, iap, invite, ads       코인, 스토어 결제·구독, 환영·초대 코인, 광고 설정
├── notification, push, release  알림함, 휴대폰 알림, 앱 버전 안내
├── report, hide, feedback       신고, 크리에이터 숨기기, 의견
├── stats, activity, clienterror 관리자 통계, 쓴 날, 웹·앱 오류 기록
├── storage, i18n                파일 저장소(이 PC · Cloudflare R2), 서버 글 영어
├── sticker                      예전 스티커 (화면에서는 안 씀)
└── common, config               공통 응답·오류, 설정
src/main/resources/
├── db/migration/V*.sql          DB 테이블 (새 파일로만 바꿈)
├── db/seed, db/samples          개발용 · 공개용 샘플
├── mapper/*.xml                 SQL
├── i18n/messages_en.tsv         서버 안내 글 영어
├── share/                       공유 카드에 그릴 유리 블록 조각
└── tonight/words.tsv            오늘 밤 조합 낱말
src/test/java/com/asmrblock/     기능별 통합 테스트 (진짜 DB·ffmpeg)
```

## 앱 `mobile/` (Expo · React Native · TypeScript)

```
src/
├── app/            화면 (파일 이름 = 주소). (tabs)/ = 홈·상점·추천·만들기·판매
├── components/     화면 조각
│   ├── brand/      유리 블록·나무판·선반·불빛
│   ├── editor/     블록 편집기 (끌기, 내 블록함)
│   └── player, tonight, sleep, upload, coin, profile …
├── audio/          재생 (전역 플레이어 하나, 편집 중 전체 듣기)
├── store/          앱 상태 (zustand)
├── lib/            계산·규칙 (대부분 웹과 같은 답, jest로 확인)
├── api/            서버 주소·요청
├── locales/        한국어·영어 사전
└── theme.ts        색·글자 크기 (화면에서 색 숫자를 직접 쓰지 않음)
assets/             아이콘, 유리 블록 그림
scripts/            스토어 사진·웹 휴대폰 화면 찍기
__tests__/          jest
```

## 웹 `frontend/` (React · Tailwind)

```
src/
├── pages/          화면
├── components/
│   ├── brand/      유리 블록·나무판·로고
│   ├── block/      상점 선반, 비슷한 소리
│   ├── home/       첫 화면(밤 협탁), 내 조합, 오늘 밤 조합
│   ├── editor/     조합 만들기 편집기
│   ├── admin/      관리자 페이지
│   └── playlist, sell, profile, request, sleep, tingle, coin, common
├── lib/            계산·규칙 (앱과 같은 답)
├── store/          상태 (zustand)
├── api/            서버 요청
├── locales/        한국어·영어 사전
├── content/        약관·개인정보 처리방침
├── styles/         global.css, 유리 블록 그림과 이름표(blocks.css)
└── assets/         첫 화면 불빛 그림, 휴대폰 그림
```

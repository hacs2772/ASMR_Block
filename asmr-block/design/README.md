# 유리 블록·첫 화면 그림 만드는 법

웹과 앱에 나오는 유리 블록, 나무판, 선반, 첫 화면의 밤 협탁, 앱 아이콘은 Blender로 만든 3D 그림이에요. 그림을 고치거나 새 트리거 색을 더할 때만 이 폴더가 필요해요. **평소 개발·배포에는 필요 없어요.**

## 준비

- Python 3.11 이상에서 `pip install bpy==5.3.1 numpy pillow` (Blender를 따로 깔 필요 없음, 그래픽 카드 없어도 됨)
- 작업 폴더(`WORK`, 저장소 밖을 추천)에 원본 넣기
  - 사진 `big/`·`ph2/`: 주소는 [`sources.json`](sources.json) (모두 CC0·퍼블릭 도메인, 파도 사진만 CC BY 2.0)
  - 재질 `mat/{이름}_{d,n,r}.jpg`: [Poly Haven](https://polyhaven.com)(CC0)의 walnut_veneer · oak_veneer_01 · clay_plaster 등 2K (d = Diffuse, n = Normal GL, r = Rough)

## 다시 만들기

```bash
cd asmr-block/design/render
WORK=~/asmr-art bash make.sh            # 전부
WORK=~/asmr-art bash make.sh parts      # 블록만
WORK=~/asmr-art Q=0.2 COLORS=blue bash make.sh parts   # 연습용으로 거칠게 한 색만 (사이트 그림은 안 바꿈)
WORK=~/asmr-art NO3D=1 bash make.sh parts # 3D는 그대로 두고 색·자르기 마무리만 다시
```

| 순서 | 만드는 것 | 나오는 곳 |
|------|-----------|------|
| `photos` | 블록 안 기본 사진 45장 (2:1로 자르고 밤 색으로) | `frontend/src/styles/img/p/` |
| `parts` | 유리 블록 10색 × 꺼짐·켜짐 (왼쪽·가운데 반복·오른쪽 + 1~3칸 짧은 블록) | `frontend/src/styles/img/b/` |
| `glow` | 켜진 블록 빛이 벽·나무에 번지는 모양 (투명도만, 색은 CSS에서) | `frontend/src/styles/img/g/` |
| `tiles` | 끝없이 이어지는 나무판·선반 | `frontend/src/styles/img/{bench,bench_start,shelf}.webp` |
| `hero` | 첫 화면 협탁: 불빛마다 따로 만든 6겹 (PC 가로·휴대폰 세로) | `frontend/src/assets/hero/` |
| `lamp` | 앱 플레이어의 버섯 전등 (꺼진 모습 + 앞 블록 불빛이 비친 모습) | `mobile/assets/glass/lamp_*.webp` |
| `icon` | 앱 아이콘·안드로이드 아이콘·첫 화면·알림 아이콘, 웹 홈 화면 아이콘·파비콘, 스토어 아이콘 | `mobile/assets/`, `frontend/public/`, `store/play/icon-512.png` |
| `phone` | 협탁 위에 세워 둔 휴대폰 (화면은 까맣게) | |
| `phone_ui` | 그 휴대폰에 진짜 앱 화면(한국어·영어)을 끼움 | `frontend/src/assets/app/` |
| `styles` | 웹 그림 이름표 | `frontend/src/styles/blocks.css` |
| `app` | 위 그림을 앱 크기로 옮기고 이름표를 만듦 | `mobile/assets/glass/`, `mobile/src/components/brand/glassImages.ts` |
| `share` | 서버가 카톡 미리보기 카드를 그릴 때 쓰는 조각 (자바는 WebP를 못 읽어서 JPEG) | `backend/src/main/resources/share/` |

앱 화면이 바뀌면 3D 없이 사진만 다시: 앱 웹 미리보기를 켜고 `mobile/scripts/make-web-phone-shots.js <WORK>` → `make.sh phone_ui`(`fin/pc.npy`·`ph.npy`가 있어야 해서 처음 한 번은 `phone`부터). 스토어 사진은 `mobile/scripts/make-store-shots.js`, 웹 링크 미리보기 그림은 `frontend/scripts/make-og-image.js`.

첫 화면 소리 4개는 `sounds.py`(ffmpeg), 출처는 웹 `/credits` 화면 = `frontend/src/lib/credits.js`.

## 규칙

- **1칸 = 돌기 하나 = 소리 1분.** 블록은 늘 돌기에 딱 맞게 끼움. 그림에서 1칸 = 100px, 블록 앞면 왼쪽 위가 (100, 90)
- 새 유리 색을 더하려면 `parts.py`의 `PAL`(유리 색) → `parts_pack.py`의 `SRC`(트리거와 짝) → `lib/glass.js`의 `GLASS_LIGHT`(번지는 빛 색) 순서로. 앱 `mobile/src/lib/glass.ts`와 서버 `share/GlassArt.java`도 똑같이 (서로 같은지 앱 jest `glass.test.ts`·서버 `GlassRulesTest`가 봄)
- 사진은 상업적으로 써도 되는 것만(CC0·퍼블릭 도메인·CC BY). CC BY-SA·출처를 모르는 사진·AI로 만든 사진은 쓰지 않기. 새로 넣으면 `sources.json`과 `lib/credits.js`에 적기

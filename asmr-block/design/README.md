# 유리 블록·첫 화면 그림 만드는 법

웹과 앱에 나오는 유리 블록, 나무판, 선반, 첫 화면의 밤 협탁은 Blender로 만든 3D 그림이에요. 그림을 고치거나 새 트리거 색을 더할 때만 이 폴더가 필요해요. **평소 개발·배포에는 필요 없어요.**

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
```

| 순서 | 만드는 것 | 나오는 곳 (`frontend/src/`) |
|------|-----------|------|
| `photos` | 블록 안 기본 사진 45장 (2:1로 자르고 밤 색으로) | `styles/img/p/` |
| `parts` | 유리 블록 10색 × 꺼짐·켜짐 (왼쪽·가운데 반복·오른쪽 + 1~3칸 짧은 블록) | `styles/img/b/` |
| `glow` | 켜진 블록 빛이 벽·나무에 번지는 모양 (투명도만, 색은 CSS에서) | `styles/img/g/` |
| `tiles` | 끝없이 이어지는 나무판·선반 | `styles/img/{bench,bench_start,shelf}.webp` |
| `hero` | 첫 화면 협탁: 불빛마다 따로 만든 6겹 (PC 가로·휴대폰 세로) | `assets/hero/` |
| `phone` | 협탁 위에 세워 둔 휴대폰 (화면 그림 `app_a·b·c.png`를 끼움) | `assets/app/` |
| `styles` | 그림 이름표 `styles/blocks.css` | |

첫 화면 소리 4개는 `sounds.py`(ffmpeg), 출처는 웹 `/credits` 화면 = `frontend/src/lib/credits.js`.

## 규칙

- **1칸 = 돌기 하나 = 소리 1분.** 블록은 늘 돌기에 딱 맞게 끼움. 그림에서 1칸 = 100px, 블록 앞면 왼쪽 위가 (100, 90)
- 새 유리 색을 더하려면 `parts.py`의 `PAL`(유리 색) → `parts_pack.py`의 `SRC`(트리거와 짝) → `lib/glass.js`의 `GLASS_LIGHT`(번지는 빛 색) 순서로. 앱 `mobile/src/lib/glass.ts`도 똑같이
- 사진은 상업적으로 써도 되는 것만(CC0·퍼블릭 도메인·CC BY). CC BY-SA·출처를 모르는 사진·AI로 만든 사진은 쓰지 않기. 새로 넣으면 `sources.json`과 `lib/credits.js`에 적기

# 스토어 사진·그래픽

구글 플레이 콘솔·앱스토어 커넥트에 그대로 올리는 그림이에요. 할 일 순서는 `docs/store_guide.md`.

| 폴더 | 무엇 | 크기 |
|---|---|---|
| `play/ko/`, `play/en/` | 휴대폰 화면 사진 6장 (`01-home` … `06-combos`) | 1080×2160 JPG |
| `play/{ko,en}/feature-graphic.png` | 그래픽 이미지 (스토어 맨 위 큰 그림) | 1024×500 |
| `play/icon-512.png` | 고해상도 아이콘 | 512×512 |
| `appstore/ko/`, `appstore/en/` | 아이폰 6.9인치 화면 사진 6장 | 1320×2868 JPG |

- 화면 사진 다시 찍기: `mobile/scripts/make-store-shots.js` (준비는 `app-shots.js` 맨 위). 지금 사진은 공개 사이트와 같은 샘플 블록으로 찍었고, 사진에서만 "샘플" 표시를 뺐어요 → **진짜 녹음 블록이 모이면 그 블록으로 다시 찍어서 올려 주세요** (스토어 사진은 실제 앱 화면이어야 해요)
- 아이콘 다시 만들기: `design/render/make.sh icon` (앱 아이콘과 같은 그림)

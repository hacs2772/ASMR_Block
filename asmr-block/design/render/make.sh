#!/bin/bash
# 블록·첫 화면 그림 다시 만들기 (README.md). 예: WORK=~/asmr-art bash make.sh parts
# 순서: photos → parts → glow → tiles → hero → lamp → icon → phone → phone_ui → styles → app → share   (이름 없이 부르면 전부, 4코어 PC에서 6시간쯤)
set -e
HERE=$(cd "$(dirname "$0")" && pwd); WEB=$HERE/../../frontend/src; PUB=$HERE/../../frontend/public; APP=$HERE/../../mobile/assets
export WORK=${WORK:-$HERE/../work}; PY=${PY:-python3}; Q=${Q:-1}   # Q=0.2 처럼 주면 연습용으로 거칠게
mkdir -p "$WORK"/{p6,g5,fin,lamp,icon,out/blk,out/glow,out/tile,out/img}; WORK=$(cd "$WORK" && pwd); cd "$WORK"
export PYTHONPATH=$HERE
n() { awk -v a="$1" -v q="$Q" 'BEGIN{v=int(a*q);print v<2?2:v}'; }
run() { # NO3D=1이면 3D는 건너뛰고 색·자르기 같은 마무리만 다시 (WORK에 만들어 둔 그림으로)
  [ "$NO3D" = 1 ] && case $1 in parts|bench|hero|lamp|icon|phone|exr2npy) return 0;; esac
  "$PY" "$HERE/$1.py" "${@:2}" 2>&1 | grep -E "^OK|Error|line [0-9]+|KB|이음새" || true
}

photos() { run rain_grade; "$PY" "$HERE/photos.py" "$WORK/out/photo"; cp out/photo/*.webp "$WEB/styles/img/p/"; }

COLORS=${COLORS:-"blue red amber honey lime rose plum green teal smoke"}   # 유리 색 (트리거와 짝은 parts_pack.py SRC)
parts() {
  for c in $COLORS; do run parts "$(n 56)" "$c:5" "$c:1" "$c:2" "$c:3"; done
  run exr2npy p6/*.exr
  [ "$COLORS" != "blue red amber honey lime rose plum green teal smoke" ] || { run parts_pack out/blk; cp out/blk/*_{l,m,r,1,2,3}.webp "$WEB/styles/img/b/"; }
}
glow() {
  for k in 1 2 3 8; do
    run bench shelf glow 24 "$(n 90)" "$WORK/g5/s$k.exr" $k
    run bench bench glow 24 "$(n 90)" "$WORK/g5/b$k.exr" $k
    run bench bench glow 24 "$(n 90)" "$WORK/g5/u$k.exr" $k 1
  done
  run exr2npy g5/*.exr; run glow_pack out/glow; cp out/glow/*_{l,m,r,1,2,3}.webp "$WEB/styles/img/g/"
}
tiles() {
  run bench shelf 28 96 "$(n 64)" "$WORK/shelf5.png"; run bench bench 28 96 "$(n 64)" "$WORK/bench5.png"
  run tiles; cp out/tile/{bench,bench_start,shelf}.webp "$WEB/styles/img/"
}
hero() {
  for m in moon lamp b0 b1 b2 b3; do
    run hero $m 2000 1125 "$(n 44)" "$WORK/fin/d_$m.exr" --exr; run hero $m 900 1600 "$(n 44)" "$WORK/fin/m_$m.exr" --exr
  done
  run exr2npy fin/[dm]_*.exr; run hero_shift; run hero_pack d_moon d_lamp d_b0 d_b1 d_b2 d_b3 n_moon n_lamp n_b0 n_b1 n_b2 n_b3
  "$PY" "$HERE/hero_still.py" "$WEB/assets/hero"
}
lamp() { # 앱 플레이어의 버섯 전등
  for m in off glow; do run lamp $m 100 "$(n 96)" "$WORK/lamp/$m.exr"; done
  run exr2npy lamp/off.exr lamp/glow.exr; run lamp_pack "$APP/glass"
}
icon() { # 앱 아이콘 (웹 홈 화면 아이콘·파비콘·스토어 아이콘까지)
  export LIT=1.55
  run icon full 1024 "$(n 96)" "$WORK/icon/full.exr" 3 4.05; run icon back 1024 "$(n 64)" "$WORK/icon/back.exr" 3 6.1; run icon front 1024 "$(n 96)" "$WORK/icon/front.exr" 3 6.1
  run exr2npy icon/full.exr icon/back.exr icon/front.exr; run icon_pack "$APP" "$PUB"; run startup_pack "$APP" "$PUB"; cp "$PUB/icon-512.png" "$HERE/../../store/play/icon-512.png"
}
appshots() { # 휴대폰에 들어갈 진짜 앱 화면이 있는지
  [ -f app_a_ko.png ] && [ -f app_c_en.png ] || { echo "앱 화면 사진이 없어요. 먼저: node mobile/scripts/make-web-phone-shots.js \"$WORK\""; exit 1; }
}
phone() { # 협탁 위에 세워 둔 휴대폰 (화면은 까맣게 찍고, 앱 화면 빛은 나무 받침에만 비침)
  appshots; run phone pc 2200 1238 "$(n 44)" "$WORK/fin/pc.exr"; run phone ph 1000 1890 "$(n 44)" "$WORK/fin/ph.exr"; run exr2npy fin/pc.exr fin/ph.exr
}
phone_ui() { # 그 휴대폰에 진짜 앱 화면을 끼움
  appshots; for l in ko en; do run phone_pack $l pc ph; done; cp out/img/p[ch]_[abc]_{ko,en}.webp "$WEB/assets/app/"
}
styles() { "$PY" "$HERE/styles.py" "$WEB/styles"; }
app() { run app_assets "$WORK/out/blk" "$WORK/out/glow"; }                       # 앱에 넣기 + 이름표 glassImages.ts
share() { run share_pack "$HERE/../../backend/src/main/resources/share"; }       # 서버가 카톡 미리보기 카드를 그릴 조각
for step in ${@:-photos parts glow tiles hero lamp icon phone phone_ui styles app share}; do echo "== $step"; $step; done

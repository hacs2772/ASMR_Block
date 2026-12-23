#!/bin/bash
# 블록·첫 화면 그림 다시 만들기 (README.md). 예: WORK=~/asmr-art bash make.sh parts
# 순서: photos → parts → glow → tiles → hero → phone → styles   (이름 없이 부르면 전부, 4코어 PC에서 5시간쯤)
set -e
HERE=$(cd "$(dirname "$0")" && pwd); WEB=$HERE/../../frontend/src
export WORK=${WORK:-$HERE/../work}; PY=${PY:-python3}; Q=${Q:-1}   # Q=0.2 처럼 주면 연습용으로 거칠게
mkdir -p "$WORK"/{p6,g5,fin,out/blk,out/glow,out/tile,out/img}; WORK=$(cd "$WORK" && pwd); cd "$WORK"
export PYTHONPATH=$HERE
n() { awk -v a="$1" -v q="$Q" 'BEGIN{v=int(a*q);print v<2?2:v}'; }
run() { "$PY" "$HERE/$1.py" "${@:2}" 2>&1 | grep -E "^OK|Error|line [0-9]+|KB|이음새" || true; }

photos() { run rain_grade; "$PY" "$HERE/photos.py" "$WORK/out/photo"; cp out/photo/*.webp "$WEB/styles/img/p/"; }

COLORS=${COLORS:-"blue red amber honey lime rose plum green teal smoke"}   # 유리 색 (트리거와 짝은 parts_pack.py SRC)
parts() {
  for c in $COLORS; do run parts "$(n 56)" "$c:5" "$c:1" "$c:2" "$c:3"; done
  run exr2npy p6/*.exr
  [ "$COLORS" = "blue red amber honey lime rose plum green teal smoke" ] && run parts_pack out/blk && cp out/blk/*.webp "$WEB/styles/img/b/"
}
glow() {
  for k in 1 2 3 8; do
    run bench shelf glow 24 "$(n 90)" "$WORK/g5/s$k.exr" $k
    run bench bench glow 24 "$(n 90)" "$WORK/g5/b$k.exr" $k
    run bench bench glow 24 "$(n 90)" "$WORK/g5/u$k.exr" $k 1
  done
  run exr2npy g5/*.exr; run glow_pack out/glow; cp out/glow/*.webp "$WEB/styles/img/g/"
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
phone() { # 화면 그림 app_a·b·c.png (1170x2532)가 WORK에 있어야 함
  run phone pc 2200 1238 "$(n 44)" "$WORK/fin/pc.exr"; run phone ph 1000 1890 "$(n 44)" "$WORK/fin/ph.exr"
  run exr2npy fin/pc.exr fin/ph.exr; run phone_pack pc ph; cp out/img/p[ch]_[abc].webp "$WEB/assets/app/"
}
styles() { "$PY" "$HERE/styles.py" "$WEB/styles"; }
for step in ${@:-photos parts glow tiles hero phone styles}; do echo "== $step"; $step; done

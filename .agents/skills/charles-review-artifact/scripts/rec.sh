#!/bin/bash
# Screen recordings and stills of a phone app for a review page.
#
#   rec.sh start ios|android <raw.mp4> [device]   start recording (device: a simulator UDID, or an adb serial;
#                                                 needed when more than one is running)
#   rec.sh stop <raw.mp4>                         stop that recording and finish the file
#   rec.sh shot ios|android <out.png> [device]    a still at full resolution
#
# Start, drive the app, stop: in one command for a scripted flow, or across calls when another tool taps.
# Then: node clip.mjs <raw.mp4> <folder>/media/<n> --from <s> --to <s>
set -euo pipefail

usage() { sed -n '2,10p' "$0" | sed 's/^# \{0,1\}//'; exit 2; }
cmd=${1:-}
[[ -n $cmd ]] || usage
if [[ $cmd == stop ]]; then out=${2:-}; else kind=${2:-}; out=${3:-}; dev=${4:-}; fi
[[ -n ${out:-} ]] || usage
mkdir -p "$(dirname "$out")"
out="$(cd "$(dirname "$out")" && pwd)/$(basename "$out")"
state="${TMPDIR:-/tmp}/review-rec-$(printf '%s' "$out" | shasum | cut -c1-12)"
adb_() { if [[ -n ${dev:-} ]]; then adb -s "$dev" "$@"; else adb "$@"; fi; }
need() { command -v "$1" >/dev/null || { echo "error: $1 not found ($2)" >&2; exit 1; }; }
now() { perl -MTime::HiRes=time -e 'printf "%.3f\n", time'; }

# "booted" picks one at random when a phone and a watch, or two phones, are booted: refuse instead.
ios_dev() {
  if [[ -n ${dev:-} ]]; then echo "$dev"; return; fi
  local booted
  booted=$(xcrun simctl list devices booted | grep "(Booted)" | sed 's/^ *//' || true)
  case $(printf '%s' "$booted" | grep -c "(Booted)" || true) in
    0) echo "error: no simulator is booted" >&2; exit 1 ;;
    1) echo booted ;;
    *) printf 'error: more than one simulator is booted; pass the UDID of the one to record:\n%s\n' "$booted" >&2; exit 1 ;;
  esac
}

# Simulators and screenrecord write a frame only when the screen changes, so a recording stops at its last change and
# a result that sits still afterwards is lost. Hold the last frame for the rest of the time it really ran.
pad_tail() {
  command -v ffmpeg >/dev/null || { echo "warning: no ffmpeg, so the still ending isn't kept" >&2; return 0; }
  local dur pad
  dur=$(ffprobe -v error -fflags +igndts -show_entries format=duration -of csv=p=0 "$1" 2>/dev/null || echo 0)
  pad=$(awk -v e="$2" -v d="${dur:-0}" 'BEGIN { p = e - d; printf "%.3f", (p > 0.05 ? p : 0) }')
  [[ $pad == 0.000 ]] && return 0
  ffmpeg -v error -y -fflags +igndts -i "$1" -vf "fps=60,tpad=stop_mode=clone:stop_duration=$pad" -an \
    -c:v libx264 -preset veryfast -crf 14 -pix_fmt yuv420p "$1.pad.mp4"
  mv -f "$1.pad.mp4" "$1"
}

case $cmd in
  shot)
    case $kind in
      ios) need xcrun "needs Xcode"; d=$(ios_dev); xcrun simctl io "$d" screenshot --type=png "$out" >/dev/null 2>&1 ;;
      android) need adb "needs Android platform-tools"; adb_ exec-out screencap -p >"$out" ;;
      *) usage ;;
    esac
    echo "$out"
    ;;
  start)
    if [[ -f $state.pid ]] && kill -0 "$(cat "$state.pid")" 2>/dev/null; then
      echo "error: already recording $out" >&2; exit 1
    fi
    case $kind in
      ios)
        need xcrun "needs Xcode"
        d=$(ios_dev)
        nohup xcrun simctl io "$d" recordVideo --codec=h264 --force "$out" >"$state.log" 2>&1 &
        ;;
      android)
        need adb "needs Android platform-tools"
        # screenrecord stops by itself after 180 s.
        nohup adb ${dev:+-s "$dev"} shell screenrecord --bit-rate 16000000 /sdcard/review-rec.mp4 >"$state.log" 2>&1 &
        ;;
      *) usage ;;
    esac
    echo $! >"$state.pid"
    printf '%s\n%s\n' "$kind" "${dev:-}" >"$state.kind"
    disown 2>/dev/null || true
    if [[ $kind == ios ]]; then
      for _ in $(seq 1 25); do grep -q "Recording started" "$state.log" 2>/dev/null && break; sleep 0.2; done
      now >"$state.t0"
    else
      now >"$state.t0"
      sleep 1.2
    fi
    if ! kill -0 "$(cat "$state.pid")" 2>/dev/null; then
      cat "$state.log" >&2; rm -f "$state.pid" "$state.kind" "$state.log" "$state.t0"; exit 1
    fi
    echo "recording $out (stop with: rec.sh stop $out)"
    ;;
  stop)
    [[ -f $state.pid ]] || { echo "error: no recording running for $out" >&2; exit 1; }
    t1=$(now)
    pid=$(cat "$state.pid")
    kind=$(sed -n 1p "$state.kind")
    dev=$(sed -n 2p "$state.kind")
    if [[ $kind == android ]]; then adb_ shell pkill -INT screenrecord >/dev/null 2>&1 || true; else kill -INT "$pid" 2>/dev/null || true; fi
    for _ in $(seq 1 50); do kill -0 "$pid" 2>/dev/null || break; sleep 0.2; done
    if [[ $kind == android ]]; then
      sleep 0.5
      adb_ pull /sdcard/review-rec.mp4 "$out" >/dev/null
      adb_ shell rm -f /sdcard/review-rec.mp4 >/dev/null 2>&1 || true
    fi
    t0=$(cat "$state.t0" 2>/dev/null || echo "$t1")
    rm -f "$state.pid" "$state.kind" "$state.log" "$state.t0"
    [[ -s $out ]] || { echo "error: the recording is empty" >&2; exit 1; }
    pad_tail "$out" "$(awk -v a="$t0" -v b="$t1" 'BEGIN { printf "%.3f", b - a }')"
    echo "$out"
    ;;
  *) usage ;;
esac

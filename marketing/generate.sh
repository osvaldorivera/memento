#!/bin/sh
set -eu

root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
bloodshot=${1:?Pass the absolute path to the Bloodshot checkout}
case "$bloodshot" in /*) ;; *) echo "Use an absolute Bloodshot path" >&2; exit 1 ;; esac
source="$root/marketing/memento.blood"
film="$bloodshot/src/examples/flagship/memento.blood"
output="$root/downloads/marketing-blood"
scratch="$root/.build/marketing-blood-render"

if [ -e "$output" ] || [ -e "$scratch" ]; then
  echo "Output or scratch directory already exists; refusing to overwrite it" >&2
  exit 1
fi
created_film=0
if [ -e "$film" ]; then
  cmp -s "$source" "$film" || { echo "Bloodshot film differs; refusing to overwrite $film" >&2; exit 1; }
else
  cp "$source" "$film"
  created_film=1
fi
mkdir -p "$root/downloads" "$root/.build"
mkdir "$output"
mkdir "$scratch"
(cd "$bloodshot" && ./scripts/bloodshot build memento)
if [ "$created_film" -eq 1 ]; then
  cmp -s "$source" "$film" || { echo "Bloodshot film changed during build; leaving it in place" >&2; exit 1; }
  rm "$film"
fi
cd "$root"
bin="$bloodshot/target/memento"

still() {
  "$bin" --still "$output/$1" --size "$2" --scale 1 --at "$3"
}

still feed-square-1080.png 1080x1080 0ms
still feed-portrait-1080x1350.png 1080x1350 0ms
still stories-1080x1920.png 1080x1920 0ms
still social-preview-1200x630.png 1200x630 0ms
still pinterest-1000x1500.png 1000x1500 0ms
still facebook-square-1440.png 1440x1440 0ms
still google-business-720.png 720x720 0ms
still carousel-01-1080.png 1080x1080 0ms
still carousel-02-1080.png 1080x1080 4000ms
still carousel-03-1080.png 1080x1080 8000ms
still carousel-04-1080.png 1080x1080 12000ms
still showcase-app-1080.png 1080x1080 16000ms
still showcase-hourglass-1080.png 1080x1080 20000ms

video() {
  "$bin" --render "$scratch/$1" --size "$2" --scale 1 --fps 30 \
    --from 0ms --to 12000ms --backend ffmpeg --no-audio \
    --preset print --crf 4 --shutter-samples 1 --shutter-deg 0
  ffmpeg -hide_banner -loglevel error -n -i "$scratch/$1" \
    -f lavfi -i anullsrc=channel_layout=stereo:sample_rate=48000 \
    -map 0:v:0 -map 1:a:0 -t 12 -c:v libx264 -preset veryfast -threads 4 \
    -pix_fmt yuv420p -b:v 6000k -minrate 6000k -maxrate 6000k -bufsize 12000k \
    -x264-params nal-hrd=cbr:force-cfr=1 -c:a aac_at -b:a 160k \
    -movflags +faststart "$output/$1"
}

video video-vertical-1080x1920.mp4 1080x1920
video video-square-1080x1080.mp4 1080x1080
video video-landscape-1920x1080.mp4 1920x1080
cp "$root/marketing/memento.blood" "$root/marketing/generate.sh" \
  "$root/marketing/platform-guide.txt" "$root/marketing/captions.txt" "$output/"
rm "$scratch/grid.png" "$scratch/video-vertical-1080x1920.mp4" \
  "$scratch/video-square-1080x1080.mp4" "$scratch/video-landscape-1920x1080.mp4"
rmdir "$scratch"
echo "Bloodshot assets written to $output"

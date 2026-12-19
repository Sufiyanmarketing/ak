#!/bin/zsh
# The finale TV plays the film itself: render a quick pass, cut four moments out of it, join them with soft channel blurs.
cd ${0:A:h}/.. && mkdir -p assets/v
[[ -f renders/pass1.mp4 && -z $1 ]] || { rm -f assets/v/tv.mp4; python3 tools/build.py >/dev/null; npx --yes hyperframes@0.10.41 render -o renders/pass1.mp4 -f 30000/1001 -q standard 2>&1 | grep -iE "rendered|error"; }
S="crop=1080:834:0"; F="scale=1284:992,setsar=1,fps=30000/1001,format=yuv420p,settb=1/30000"
ffmpeg -v error -y -ss 2.08 -t 0.95 -i renders/pass1.mp4 -ss 6.35 -t 0.95 -i renders/pass1.mp4 -ss 11.2 -t 0.95 -i renders/pass1.mp4 -ss 17.0 -t 0.8 -i renders/pass1.mp4 -an -filter_complex \
"[0:v]${S}:330,${F}[a];[1:v]${S}:400,${F}[b];[2:v]${S}:250,${F}[c];[3:v]${S}:470,${F},tpad=stop_mode=clone:stop_duration=4[d];[a][b]xfade=hblur:duration=0.2:offset=0.75[x];[x][c]xfade=hblur:duration=0.2:offset=1.5[y];[y][d]xfade=hblur:duration=0.2:offset=2.25,trim=0:5.5[v]" -map "[v]" -c:v libx264 -crf 14 -g 10 -pix_fmt yuv420p assets/v/tv.mp4
python3 tools/build.py
